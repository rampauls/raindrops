(function attachEquationGenerator(global) {
    const DEFAULT_OPERATIONS = ["+"];
    const DEFAULT_DIGITS = [1];

    const randomChoice = (items) => items[Math.floor(Math.random() * items.length)];
    const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

    function sanitizeOperations(operations) {
        if (!Array.isArray(operations) || operations.length === 0) {
            return [...DEFAULT_OPERATIONS];
        }
        return operations;
    }

    function sanitizeDigits(digits) {
        if (!Array.isArray(digits) || digits.length === 0) {
            return [...DEFAULT_DIGITS];
        }
        return digits;
    }

    function normalizeDigitCount(operation, digitCount) {
        if (operation === "×" || operation === "÷") {
            return Math.min(2, digitCount);
        }
        return digitCount;
    }

    function randomOperand(digitCount, { allowZero = true, min = null } = {}) {
        if (digitCount <= 1) {
            const low = allowZero ? 0 : 1;
            const high = 9;
            return randomInt(low, high);
        }
        const lowerBound = min !== null ? min : Math.pow(10, digitCount - 1);
        const upperBound = Math.pow(10, digitCount) - 1;
        return randomInt(lowerBound, upperBound);
    }

    function generateEquation(settings = {}) {
        const operations = sanitizeOperations(settings.operations);
        const digits = sanitizeDigits(settings.digits);
        const operation = randomChoice(operations);
        const leftDigits = normalizeDigitCount(operation, randomChoice(digits));
        const rightDigits = normalizeDigitCount(operation, randomChoice(digits));

        let expression = "";
        let answer = 0;

        if (operation === "÷") {
            const divisor = Math.max(1, randomOperand(rightDigits, { allowZero: false }));
            const quotient = Math.max(1, randomOperand(leftDigits, { allowZero: false }));
            const dividend = divisor * quotient;
            expression = `${dividend} ÷ ${divisor}`;
            answer = quotient;
            return { expression, answer };
        }

        let left = randomOperand(leftDigits, { allowZero: true });
        let right = randomOperand(rightDigits, { allowZero: true });

        switch (operation) {
            case "+":
                expression = `${left} + ${right}`;
                answer = left + right;
                break;
            case "-":
                if (left < right) {
                    [left, right] = [right, left];
                }
                expression = `${left} - ${right}`;
                answer = left - right;
                break;
            case "×":
                left = Math.max(1, left);
                right = Math.max(1, right);
                expression = `${left} × ${right}`;
                answer = left * right;
                break;
            default:
                expression = `${left} + ${right}`;
                answer = left + right;
        }

        return { expression, answer };
    }

    global.EquationGenerator = {
        generateEquation
    };
})(window);
