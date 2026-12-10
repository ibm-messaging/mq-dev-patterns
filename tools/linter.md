# Python Linter (`linter.sh`) Setup and Execution Guide

This document describes how to configure your environment across **macOS**, **Linux**, and **Windows** platforms to run Python linting against the repository using `flake8` and `pylint`.

---

## Overview

The linting process runs static analysis tools across Python modules in the repository:
- **`flake8`**: Checks PEP 8 compliance, syntax errors, and complexity using configuration from [`tools/tox.ini`](tools/tox.ini:1).
- **`pylint`**: Analyzes code quality, conventions, and potential bugs using configuration from [`tools/pylintrc`](tools/pylintrc:1).

---

## Platform Setup Guides

### 1. macOS Setup

#### Step 1.1: Verify or Install Python 3
Check if Python 3 is installed:
```bash
python3 --version
```
If Python 3 is missing, install it via Homebrew:
```bash
brew install python
```

#### Step 1.2: Create the Virtual Environment (`tests/venv`)
From the root of the repository:
```bash
mkdir -p tests
python3 -m venv tests/venv
```

#### Step 1.3: Install Linting Packages
Activate the virtual environment and install the required tools:
```bash
source tests/venv/bin/activate
pip install --upgrade pip
pip install flake8 pylint ddt ibmmq pytest pytest-cov
```

#### Step 1.4: Execute `linter.sh`
```bash
chmod +x tools/linter.sh
cd tools
./linter.sh
```

---

### 2. Linux Setup (Ubuntu / Debian / RHEL / Fedora)

#### Step 2.1: Install Python 3, venv, and pip

**On Ubuntu / Debian:**
```bash
sudo apt update
sudo apt install -y python3 python3-venv python3-pip
```

**On RHEL / Fedora / AlmaLinux / Rocky Linux:**
```bash
sudo dnf install -y python3 python3-pip
```

#### Step 2.2: Create the Virtual Environment (`tests/venv`)
From the root of the repository:
```bash
mkdir -p tests
python3 -m venv tests/venv
```

#### Step 2.3: Install Linting Packages
Activate the virtual environment and install the dependencies:
```bash
source tests/venv/bin/activate
pip install --upgrade pip
pip install flake8 pylint ddt ibmmq pytest pytest-cov
```

#### Step 2.4: Execute `linter.sh`
```bash
chmod +x tools/linter.sh
cd tools
./linter.sh
```

---

### 3. Windows Setup

On Windows, you can run the linters via **Windows Subsystem for Linux (WSL)**, **Git Bash**, or natively via **PowerShell**.

#### Option A: Windows Subsystem for Linux (WSL) — Recommended for `linter.sh`
WSL provides a native Linux environment and executes [`tools/linter.sh`](tools/linter.sh:1) directly without modification.

1. Open your WSL terminal (e.g. Ubuntu).
2. Navigate to your repository folder:
   ```bash
   cd /mnt/c/path/to/mq-dev-patterns
   ```
3. Follow the [Linux Setup](#2-linux-setup-ubuntu--debian--rhel--fedora) steps above.

---

#### Option B: Native Windows (PowerShell)

#### Step 3.B.1: Install Python 3
1. Download and install Python 3 from [python.org](https://www.python.org/) or via winget:
   ```powershell
   winget install Python.Python.3.11
   ```
2. Ensure **"Add python.exe to PATH"** is selected during installation.

#### Step 3.B.2: Create Virtual Environment
From the repository root:
```powershell
New-Item -ItemType Directory -Force -Path tests
python -m venv tests\venv
```

#### Step 3.B.3: Activate and Install Packages
In PowerShell:
```powershell
# Activate venv (if script execution is restricted, run: Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process)
.\tests\venv\Scripts\Activate.ps1

# Upgrade pip and install packages
python -m pip install --upgrade pip
pip install flake8 pylint ddt ibmmq pytest pytest-cov
```

#### Step 3.B.4: Run Linters in PowerShell
To run the linters with the repository configurations:
```powershell
# Run flake8 using tox.ini config
flake8 --config=tools\tox.ini Python

# Run pylint using pylintrc config
$env:PYTHONPATH="tests\venv;Python;."
pylint --rcfile=tools\pylintrc Python
```

---

#### Option C: Git Bash

In Windows native virtual environments, scripts reside in `tests/venv/Scripts/` instead of `tests/venv/bin/`. To allow [`tools/linter.sh`](tools/linter.sh:31) to find the activation script under Git Bash:

1. Create the virtual environment and alias `bin` to `Scripts`:
   ```bash
   mkdir -p tests
   python -m venv tests/venv
   cp -r tests/venv/Scripts tests/venv/bin   # or create symlink if permissions allow
   ```
2. Activate and install packages:
   ```bash
   source tests/venv/Scripts/activate
   pip install --upgrade pip
   pip install flake8 pylint ddt ibmmq pytest pytest-cov
   ```
3. Run the script:
   ```bash
   cd tools
   ./linter.sh
   ```

---

## Execution Options

Because [`tools/linter.sh`](tools/linter.sh:26) resolves the repository root using `root=$curdir/..`, always execute the shell script from within the `tools/` directory.

### Run on Default Python Directories
```bash
cd tools
./linter.sh
```

### Run on Specific Files
Pass target Python files (relative to the `Python/` directory) as arguments:
```bash
cd tools
./linter.sh basicput.py
```

---

## Configuration Files

The linter references two configuration files in the `tools/` directory:

- **[`tools/tox.ini`](tools/tox.ini)**: Configures `flake8` settings (e.g., maximum line length, excluded rules).
- **[`tools/pylintrc`](tools/pylintrc)**: Configures `pylint` rules (e.g., disabled checks, variable naming for sample apps).

---

## Troubleshooting

- **`ERROR: Cannot activate venv: venv`**:
  Make sure you ran the script from inside the `tools/` directory (`cd tools && ./linter.sh`) and that the virtual environment exists at `../tests/venv`.
- **Windows `activate.ps1 cannot be loaded because running scripts is disabled`**:
  Run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope Process` in your PowerShell session before activating.
- **`ModuleNotFoundError` / missing imports in pylint**:
  Ensure packages (`flake8`, `pylint`, `ibmmq`, `ddt`) were installed inside `tests/venv` using `pip install`.
