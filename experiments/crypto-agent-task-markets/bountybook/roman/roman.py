"""Roman numeral conversion for canonical values from 1 through 3999."""

_ROMAN_PAIRS = (
    (1000, "M"),
    (900, "CM"),
    (500, "D"),
    (400, "CD"),
    (100, "C"),
    (90, "XC"),
    (50, "L"),
    (40, "XL"),
    (10, "X"),
    (9, "IX"),
    (5, "V"),
    (4, "IV"),
    (1, "I"),
)


def to_roman(n: int) -> str:
    """Convert an integer in the inclusive range 1..3999 to Roman numerals."""
    if not isinstance(n, int) or isinstance(n, bool) or not 1 <= n <= 3999:
        raise ValueError("n must be an integer from 1 to 3999")

    remaining = n
    parts = []
    for value, symbol in _ROMAN_PAIRS:
        count, remaining = divmod(remaining, value)
        if count:
            parts.append(symbol * count)
    return "".join(parts)


def from_roman(s: str) -> int:
    """Convert a canonical Roman numeral string to an integer."""
    if not isinstance(s, str) or not s:
        raise ValueError("s must be a non-empty Roman numeral string")

    index = 0
    total = 0
    while index < len(s):
        for value, symbol in _ROMAN_PAIRS:
            if s.startswith(symbol, index):
                total += value
                index += len(symbol)
                break
        else:
            raise ValueError("invalid Roman numeral")

    if not 1 <= total <= 3999 or to_roman(total) != s:
        raise ValueError("invalid Roman numeral")
    return total
