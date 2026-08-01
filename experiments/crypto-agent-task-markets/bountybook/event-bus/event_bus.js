"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventBus = void 0;
class EventBus {
    constructor() {
        this.handlers = new Map();
    }
    on(event, handler) {
        let eventHandlers = this.handlers.get(event);
        if (!eventHandlers) {
            eventHandlers = new Set();
            this.handlers.set(event, eventHandlers);
        }
        eventHandlers.add(handler);
    }
    off(event, handler) {
        const eventHandlers = this.handlers.get(event);
        if (!eventHandlers)
            return;
        eventHandlers.delete(handler);
        if (eventHandlers.size === 0) {
            this.handlers.delete(event);
        }
    }
    emit(event, ...args) {
        const eventHandlers = this.handlers.get(event);
        if (!eventHandlers)
            return;
        for (const handler of [...eventHandlers]) {
            handler(...args);
        }
    }
}
exports.EventBus = EventBus;
