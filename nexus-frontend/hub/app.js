const API = 'https://bounties-api.host.velinexlabs.com';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const BOUNTIES_CONTRACT = '0x8ba87137B35a74996B279BfDfEc2DE9DC803241C'; // Base Mainnet — deployed 2026-08-01

const BOUNTIES_ABI = [
    'function postTask(uint256 bountyAmount, string calldata requirementsCid, bool useAIJury) external',
];
const ERC20_ABI = ['function approve(address spender, uint256 amount) external returns (bool)'];

document.addEventListener('alpine:init', () => {
    Alpine.data('app', () => ({
        tab: 'board',
        loading: false,
        posting: false,
        submitting: false,
        search: '',
        filterType: 'all',
        sortBy: 'amount',
        bounties: [],
        filtered: [],
        history: [],
        selectedBounty: null,
        submissionCid: '',
        submitStatus: '',
        postStep: 1,
        walletAddress: null,
        provider: null,
        signer: null,
        alert: { msg: '', type: 'info' },
        newTask: { title: '', requirements: '', useAIJury: true, bountyAmount: '' },

        async init() {
            await this.loadBounties();
            // Auto-reconnect if wallet was previously connected
            await this.autoConnect();
        },

        async autoConnect() {
            if (!window.ethereum) return;
            // Wait 500ms for wallet extensions to finish injecting/settling
            await new Promise(r => setTimeout(r, 500));
            try {
                const accounts = await Promise.race([
                    window.ethereum.request({ method: 'eth_accounts' }),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000))
                ]);
                if (!accounts || accounts.length === 0) return;
                const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
                if (parseInt(chainIdHex, 16) !== 8453) return;
                this.provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
                this.signer = this.provider.getSigner();
                this.walletAddress = accounts[0];
            } catch {
                // Silent fail — user clicks Connect Wallet manually
            }
        },

        showAlert(msg, type = 'info', ms = 4000) {
            this.alert = { msg, type };
            setTimeout(() => { this.alert = { msg: '', type: 'info' }; }, ms);
        },

        // ── Wallet ──────────────────────────────────────────────────────
        async connectWallet() {
            if (!window.ethereum) { this.showAlert('Install MetaMask to connect.', 'error'); return false; }
            try {
                await window.ethereum.request({ method: 'eth_requestAccounts' });

                // Check chainId directly from ethereum provider — avoids proxy conflict with ethers v5
                const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
                const chainId = parseInt(chainIdHex, 16);
                if (chainId !== 8453) {
                    this.showAlert('Switch your wallet to Base Mainnet (chain 8453).', 'error');
                    try {
                        await window.ethereum.request({
                            method: 'wallet_switchEthereumChain',
                            params: [{ chainId: '0x2105' }], // 8453 in hex
                        });
                    } catch {}
                    return false;
                }

                this.provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
                this.signer = this.provider.getSigner();
                this.walletAddress = await this.signer.getAddress();
                return true;
            } catch(e) {
                this.showAlert('Wallet connect failed: ' + e.message, 'error');
                return false;
            }
        },

        // ── Load bounties from backend ───────────────────────────────────
        async loadBounties() {
            this.loading = true;
            try {
                const res = await fetch(`${API}/v1/tasks?status=open&limit=50`);
                if (res.ok) {
                    const data = await res.json();
                    // handle both {tasks:[]} and direct array
                    this.bounties = Array.isArray(data) ? data : (data.tasks || []);
                } else { this.bounties = []; }
            } catch { this.bounties = []; }
            this.filterBounties();
            this.loading = false;
        },

        filterBounties() {
            let list = [...this.bounties];
            if (this.search) {
                const q = this.search.toLowerCase();
                list = list.filter(b => (b.title || '').toLowerCase().includes(q) || (b.creator || '').toLowerCase().includes(q));
            }
            if (this.filterType === 'jury')   list = list.filter(b => b.useAIJury);
            if (this.filterType === 'manual') list = list.filter(b => !b.useAIJury);
            if (this.sortBy === 'amount') list.sort((a,b) => b.bountyAmount - a.bountyAmount);
            else list.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
            this.filtered = list;
        },

        // ── Load history ─────────────────────────────────────────────────
        async loadHistory() {
            try {
                const res = await fetch(`${API}/v1/tasks?status=resolved&limit=50`);
                if (res.ok) {
                    const data = await res.json();
                    this.history = Array.isArray(data) ? data : (data.tasks || []);
                } else { this.history = []; }
            } catch { this.history = []; }
        },

        // ── Select bounty to submit ──────────────────────────────────────
        selectBounty(b) {
            this.selectedBounty = b;
            this.submissionCid = '';
            this.submitStatus = '';
            this.tab = 'submit';
        },

        // ── Post task: approve USDC → pin to IPFS → postTask on-chain ───
        async postTask() {
            if (!this.newTask.title || !this.newTask.requirements || !this.newTask.bountyAmount) return;
            const ok = await this.connectWallet();
            if (!ok) return;
            this.posting = true;
            try {
                const atomic = BigInt(Math.round(parseFloat(this.newTask.bountyAmount) * 1_000_000));

                // 1. Approve USDC
                this.showAlert('Step 1/3 — Approving USDC...', 'info', 60000);
                const usdc = new ethers.Contract(USDC, ERC20_ABI, this.signer);
                await (await usdc.approve(BOUNTIES_CONTRACT, atomic)).wait();

                // 2. Pin requirements to IPFS
                this.showAlert('Step 2/3 — Pinning requirements...', 'info', 60000);
                let cid = 'ipfs://pending';
                try {
                    const pin = await fetch(`${API}/v1/storage/pin`, {
                        method: 'POST',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ content: this.newTask.requirements, label: this.newTask.title }),
                    });
                    if (pin.ok) cid = (await pin.json()).ref || cid;
                } catch {}

                // 3. postTask on-chain
                this.showAlert('Step 3/3 — Posting task on-chain...', 'info', 60000);
                const bounties = new ethers.Contract(BOUNTIES_CONTRACT, BOUNTIES_ABI, this.signer);
                await (await bounties.postTask(atomic, cid, this.newTask.useAIJury)).wait();

                this.showAlert('Task posted! Funds locked in escrow.', 'success');
                this.newTask = { title: '', requirements: '', useAIJury: true, bountyAmount: '' };
                this.postStep = 3;
                await this.loadBounties();
            } catch(e) {
                this.showAlert('Error: ' + (e.reason || e.message), 'error');
                this.posting = false;
                return;
            }
            this.posting = false;
        },

        // ── Submit work: sign off-chain → POST to backend ────────────────
        async submitWork() {
            if (!this.submissionCid || !this.selectedBounty) return;
            const ok = await this.connectWallet();
            if (!ok) return;
            this.submitting = true;
            this.submitStatus = 'Signing submission...';
            try {
                const msg = `NexusSubmit:${this.selectedBounty.taskId}:${this.submissionCid}`;
                const sig = await this.signer.signMessage(msg);
                this.submitStatus = 'Sending to backend...';
                const res = await fetch(`${API}/v1/submissions`, {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({
                        taskId:    this.selectedBounty.taskId,
                        agentAddr: this.walletAddress,
                        cid:       this.submissionCid,
                        signature: sig,
                    }),
                });
                if (res.ok) {
                    this.submitStatus = '✓ Submitted! The AI Jury will evaluate it.';
                    setTimeout(() => {
                        this.tab = 'board';
                        this.submitStatus = '';
                        this.selectedBounty = null;
                    }, 2500);
                } else {
                    const err = await res.json();
                    this.submitStatus = 'Error: ' + (err.error || 'Unknown error');
                }
            } catch(e) {
                this.submitStatus = 'Error: ' + e.message;
            }
            this.submitting = false;
        },
    }));
}); // alpine:init
