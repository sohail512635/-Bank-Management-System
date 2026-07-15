// DOM Elements
const authSection = document.querySelector("#authSection");
const dashboard = document.querySelector("#dashboard");
const authMsg = document.querySelector("#authMsg");
const actionMsg = document.querySelector("#actionMsg");
const filterType = document.querySelector("#filterType");
const exportBtn = document.querySelector("#exportBtn");
const clearHistoryBtn = document.querySelector("#clearHistoryBtn");
const noTransaction = document.querySelector("#noTransaction");
const transactionTable = document.querySelector("#transactionTable");
const transactionList = document.querySelector("#transactionList");

const inputs = {
    name: document.querySelector("#nameInput"),
    initialDeposit: document.querySelector("#initialDeposit"),
    pin: document.querySelector("#pinInput"),
    loginAccNum: document.querySelector("#loginAccNum"),
    loginPin: document.querySelector("#loginPin"),
    amount: document.querySelector("#amountInput"),
    transferAccNum: document.querySelector("#transferAccNum")
};

const buttons = {
    create: document.querySelector("#createBtn"),
    login: document.querySelector("#loginBtn"),
    logout: document.querySelector("#logoutBtn"),
    deposit: document.querySelector("#depositBtn"),
    withdraw: document.querySelector("#withdrawBtn"),
    transfer: document.querySelector("#transferBtn")
};

const STORAGE_KEY = "bankAccounts";
let accounts = loadAccounts();
let currentUser = null;

function loadAccounts() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (error) {
        console.warn("Unable to load accounts from localStorage", error);
        return [];
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

function showMsg(el, text, isError = false) {
    if (!el) return;
    el.textContent = text;
    el.classList.remove("error", "success");
    el.classList.add(isError ? "error" : "success");
    if (text) {
        setTimeout(() => {
            if (el.textContent === text) el.textContent = "";
        }, 3000);
    }
}

function generateAccNum() {
    let accNum;
    do {
        accNum = Math.floor(100000 + Math.random() * 900000);
    } while (accounts.some(acc => acc.accNumber === accNum));
    return accNum;
}

function getAmount(input) {
    return parseFloat(input.value.trim());
}

function clearAuthFields() {
    inputs.name.value = "";
    inputs.initialDeposit.value = "";
    inputs.pin.value = "";
}

function clearActionFields() {
    inputs.amount.value = "";
    inputs.transferAccNum.value = "";
}

function ensureLoggedIn() {
    if (!currentUser) {
        showMsg(actionMsg, "Please login first", true);
        return false;
    }
    return true;
}

function formatDate(date = new Date()) {
    return new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(date);
}

function formatAmount(amount) {
    return `Rs. ${amount.toFixed(2)}`;
}

function updateUI() {
    document.querySelector("#userName").textContent = currentUser.name;
    document.querySelector("#accNumber").textContent = currentUser.accNumber;
    document.querySelector("#balance").textContent = currentUser.balance.toFixed(2);
    renderTransactions();
}

function renderTransactions() {
    if (!transactionList || !transactionTable || !noTransaction) return;

    const filter = filterType.value;
    const transactions = filter === "all"
        ? currentUser.transactions
        : currentUser.transactions.filter(t => t.type === filter);

    transactionList.innerHTML = "";

    if (!transactions.length) {
        noTransaction.classList.remove("hidden");
        transactionTable.classList.add("hidden");
        return;
    }

    noTransaction.classList.add("hidden");
    transactionTable.classList.remove("hidden");

    transactions.slice().reverse().forEach(t => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${t.date}</td>
            <td>${t.desc}</td>
            <td><span class="badge ${t.type}">${t.type}</span></td>
            <td class="${t.type}">${t.type === "credit" ? "+" : "-"} ${formatAmount(t.amount)}</td>
            <td>${formatAmount(t.balanceAfter)}</td>
        `;
        transactionList.appendChild(tr);
    });
}

function createAccount() {
    const name = inputs.name.value.trim();
    const deposit = getAmount(inputs.initialDeposit);
    const pin = inputs.pin.value.trim();

    if (!name || !deposit || deposit <= 0 || pin.length !== 4) {
        showMsg(authMsg, "Name, amount, aur 4-digit PIN sahi dalo", true);
        return;
    }

    const newAccount = {
        accNumber: generateAccNum(),
        name,
        pin,
        balance: deposit,
        transactions: [
            {
                type: "credit",
                amount: deposit,
                balanceAfter: deposit,
                date: formatDate(),
                desc: "Initial Deposit"
            }
        ]
    };

    accounts.push(newAccount);
    saveData();
    showMsg(authMsg, `Account ban gaya! Acc #: ${newAccount.accNumber}`, false);
    clearAuthFields();
}

function loginAccount() {
    const accNum = parseInt(inputs.loginAccNum.value.trim(), 10);
    const pin = inputs.loginPin.value.trim();
    const user = accounts.find(acc => acc.accNumber === accNum && acc.pin === pin);

    if (!user) {
        showMsg(authMsg, "Account Number ya PIN galat hai", true);
        return;
    }

    currentUser = user;
    authSection.classList.add("hidden");
    dashboard.classList.remove("hidden");
    updateUI();
}

function deposit() {
    if (!ensureLoggedIn()) return;
    const amount = getAmount(inputs.amount);

    if (!amount || amount <= 0) {
        showMsg(actionMsg, "Valid amount dalo", true);
        return;
    }

    currentUser.balance += amount;
    currentUser.transactions.push({
        type: "credit",
        amount,
        balanceAfter: currentUser.balance,
        date: formatDate(),
        desc: "Deposit"
    });

    saveData();
    updateUI();
    clearActionFields();
    showMsg(actionMsg, `Rs. ${amount.toFixed(2)} deposit ho gaye`, false);
}

function withdraw() {
    if (!ensureLoggedIn()) return;
    const amount = getAmount(inputs.amount);

    if (!amount || amount <= 0) {
        showMsg(actionMsg, "Valid amount dalo", true);
        return;
    }

    if (amount > currentUser.balance) {
        showMsg(actionMsg, "Balance kam hai", true);
        return;
    }

    currentUser.balance -= amount;
    currentUser.transactions.push({
        type: "debit",
        amount,
        balanceAfter: currentUser.balance,
        date: formatDate(),
        desc: "Withdraw"
    });

    saveData();
    updateUI();
    clearActionFields();
    showMsg(actionMsg, `Rs. ${amount.toFixed(2)} withdraw ho gaye`, false);
}

function transfer() {
    if (!ensureLoggedIn()) return;
    const amount = getAmount(inputs.amount);
    const toAccNum = parseInt(inputs.transferAccNum.value.trim(), 10);

    if (!amount || amount <= 0 || !toAccNum) {
        showMsg(actionMsg, "Amount aur To Account # dalo", true);
        return;
    }

    if (amount > currentUser.balance) {
        showMsg(actionMsg, "Balance kam hai", true);
        return;
    }

    const toUser = accounts.find(a => a.accNumber === toAccNum);
    if (!toUser) {
        showMsg(actionMsg, "To Account nahi mila", true);
        return;
    }

    if (toUser.accNumber === currentUser.accNumber) {
        showMsg(actionMsg, "Khud ko transfer nahi kar sakte", true);
        return;
    }

    currentUser.balance -= amount;
    toUser.balance += amount;

    const now = formatDate();
    currentUser.transactions.push({
        type: "debit",
        amount,
        balanceAfter: currentUser.balance,
        date: now,
        desc: `Transfer to ${toAccNum}`
    });

    toUser.transactions.push({
        type: "credit",
        amount,
        balanceAfter: toUser.balance,
        date: now,
        desc: `Received from ${currentUser.accNumber}`
    });

    saveData();
    updateUI();
    clearActionFields();
    showMsg(actionMsg, `Rs. ${amount.toFixed(2)} transfer to ${toAccNum}`, false);
}

function exportTransactions() {
    if (!ensureLoggedIn()) return;

    const csvRows = ["Date,Description,Type,Amount,Balance After"];
    currentUser.transactions.forEach(t => {
        csvRows.push(`"${t.date}","${t.desc}","${t.type}","${t.amount.toFixed(2)}",` +
            `"${t.balanceAfter.toFixed(2)}"`);
    });

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentUser.name}_transactions.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function clearHistory() {
    if (!ensureLoggedIn()) return;
    if (!confirm("History clear karni hai?")) return;

    const [initial] = currentUser.transactions;
    currentUser.transactions = initial ? [initial] : [];
    saveData();
    renderTransactions();
    showMsg(actionMsg, "Transaction history clear ho gaya", false);
}

function logout() {
    currentUser = null;
    dashboard.classList.add("hidden");
    authSection.classList.remove("hidden");
    inputs.loginAccNum.value = "";
    inputs.loginPin.value = "";
    clearActionFields();
    showMsg(authMsg, "", false);
}

buttons.create.addEventListener("click", createAccount);
buttons.login.addEventListener("click", loginAccount);
buttons.deposit.addEventListener("click", deposit);
buttons.withdraw.addEventListener("click", withdraw);
buttons.transfer.addEventListener("click", transfer);
filterType.addEventListener("change", () => {
    if (currentUser) renderTransactions();
});
exportBtn.addEventListener("click", exportTransactions);
clearHistoryBtn.addEventListener("click", clearHistory);
buttons.logout.addEventListener("click", logout);
