# Version Checker (`checkVer.sh`) Setup and Execution Guide

This document describes how to configure your environment across **macOS**, **Linux**, and **Windows** platforms to run [`tools/checkVer.sh`](tools/checkVer.sh:1) to scan the repository for outdated IBM MQ dependencies and configurations.

---

## Overview

The `checkVer.sh` script queries remote package registries (npm, GitHub, PyPI, Maven Central, NuGet, IBM Public DHE) to retrieve the latest released versions of MQ components and compares them against configuration files (`package.json`, `go.mod`, `pom.xml`, `requirements.txt`, `uv.lock`, `server.xml`, `*.csproj`, `Dockerfile`, `docker-compose.yaml`, etc.) across the repository.

---

## Platform Prerequisites & Setup

The script strictly checks for the presence of **`curl`**, **`jq`**, **`dos2unix`**, and **`html2text`**. Installing **`yq`** is also strongly recommended for accurate XML and YAML parsing.

---

### 1. macOS Setup

#### Step 1.1: Install Homebrew (if not installed)
```bash
# Check if Homebrew is installed
brew --version

# If not installed, run:
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

#### Step 1.2: Configure Shell Environment (`PATH`)
**For Apple Silicon Macs (M1/M2/M3/M4):**
```bash
echo 'export PATH="/opt/homebrew/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

**For Intel Macs:**
```bash
echo 'export PATH="/usr/local/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

#### Step 1.3: Install Required Packages
```bash
brew install jq dos2unix html2text yq
```
*(Note: `curl` is pre-installed with macOS at `/usr/bin/curl`.)*

---

### 2. Linux Setup (Ubuntu / Debian / RHEL / Fedora)

#### Ubuntu / Debian
```bash
sudo apt update
sudo apt install -y curl jq dos2unix python3-html2text

# Install yq (via snap or binary release)
sudo snap install yq 2>/dev/null || sudo apt install -y yq
```

#### RHEL / Fedora / AlmaLinux / Rocky Linux / CentOS
```bash
sudo dnf install -y curl jq dos2unix python3-html2text yq
```

---

### 3. Windows Setup

On Windows, `checkVer.sh` requires a Bash shell environment. You can run it via **Windows Subsystem for Linux (WSL)** or **Git Bash**.

#### Option A: Windows Subsystem for Linux (WSL) — Recommended
WSL provides a native Linux environment to run the script seamlessly.

1. Open your WSL terminal (e.g., Ubuntu).
2. Navigate to your repository:
   ```bash
   cd /mnt/c/path/to/mq-dev-patterns
   ```
3. Install dependencies:
   ```bash
   sudo apt update
   sudo apt install -y curl jq dos2unix python3-html2text yq
   ```
4. Run the script:
   ```bash
   ./tools/checkVer.sh
   ```

---

#### Option B: Git Bash with Package Managers (Winget / Chocolatey / Pip)

1. Open **PowerShell** as Administrator to install command-line tools:

   **Using Winget:**
   ```powershell
   winget install jqlang.jq
   winget install MikeFarah.yq
   winget install cURL.cURL
   ```

   **Using Chocolatey:**
   ```powershell
   choco install -y jq yq curl dos2unix
   ```

2. Install `html2text` via Python `pip`:
   ```powershell
   pip install html2text
   ```

3. Open **Git Bash**, navigate to the repository, and run:
   ```bash
   ./tools/checkVer.sh
   ```

---

## Verifying Installed Dependencies

Confirm that all prerequisite tools are available in your `$PATH`:

```bash
which curl jq dos2unix html2text yq
```

---

## Execution

### 1. Set Execution Permissions (macOS / Linux / WSL)
```bash
chmod +x tools/checkVer.sh
```

### 2. Run the Script
From the root of the repository:

```bash
./tools/checkVer.sh
```

This outputs the report to `stdout` and automatically writes a markdown report to [`tools/checkVer_output.md`](checkVer_output.md).

### 3. Custom Target Directory & Output File
You can specify a target directory as the 1st parameter and a custom output markdown file path as the 2nd parameter:

```bash
# Scan current directory and output to custom file
./tools/checkVer.sh . ./my_report.md
```

---

## CI/CD Automation (GitHub Actions)

An automated GitHub Actions workflow is configured in [`.github/workflows/check-version.yml`](../.github/workflows/check-version.yml):

- **Trigger:** Runs automatically when a pull request is merged into `master` or `main` (`pull_request: types: [closed]` with `merged == true`) and contains changes in language coding directories, or via manual trigger (`workflow_dispatch`).
- **Authorization & Authentication:**
  - **Runner Service Identity:** Authenticates using GitHub Actions' built-in `GITHUB_TOKEN` scoped to the repository runner.
  - **Repository Permissions:** Authorized via `permissions: contents: write` declared in the workflow to read the repository and push updated reports back to the target branch.
  - **Git Commit Identity:** Commits and pushes changes under the bot identity `github-actions[bot]` (`github-actions[bot]@users.noreply.github.com`).
  - **External Registry Access:** The `checkVer.sh` script queries public package registries (npm, GitHub, PyPI, Maven Central, NuGet, IBM Public DHE) anonymously over public HTTPS without requiring external API credentials.
  - **Triggering Actor:** The GitHub user who merged the pull request (or manually triggered the workflow) is recorded as the workflow event actor (`github.actor`).
- **Actions Performed:**
  1. Installs prerequisite tools (`curl`, `jq`, `dos2unix`, `python3-html2text`, `yq`).
  2. Executes [`tools/checkVer.sh`](checkVer.sh:1) against the repository.
  3. Publishes the report directly to the GitHub Step Summary.
  4. Uploads [`tools/checkVer_output.md`](checkVer_output.md) as a workflow artifact.
  5. Automatically commits and pushes the updated [`tools/checkVer_output.md`](checkVer_output.md) if dependency changes are detected.

---

## Checked Components

| Component / Language | Registry Checked | Files Inspected |
|---|---|---|
| **Node.js** (`ibmmq`) | npm (`registry.npmjs.org`) | `package.json` (dependencies & `allowScripts`) |
| **Go** (`mq-golang`) | GitHub Releases (`api.github.com`) | `go.mod`, `*.yaml` |
| **Python** (`ibmmq`) | PyPI (`pypi.org`) | `requirement*.txt`, `uv.lock` |
| **Java JMS/Jakarta** (`com.ibm.mq.jakarta.client`, `com.ibm.mq.allclient`) | Maven Central (`repo1.maven.org`) | `pom*.xml` |
| **Spring Boot Starter** (`mq-jms-spring-boot-starter`) | Maven Central (`repo1.maven.org`) | `pom*.xml` |
| **WebSphere MQ RA** (`jmsra`) | Maven Central (`repo1.maven.org`) | `server*.xml` (OpenLiberty) |
| **.NET** (`IBMXMSDotnetClient`) | NuGet (`api.nuget.org`) | `*.csproj` |
| **MQ Redistributable Client** | IBM DHE (`public.dhe.ibm.com`) | `docker-compose.*`, `Dockerfile*` |

---

## Troubleshooting

- **Timeout / Slow Network:** The script queries external registries. Ensure your network or VPN allows outbound HTTPS connections to `registry.npmjs.org`, `api.github.com`, `pypi.org`, `repo1.maven.org`, `api.nuget.org`, and `public.dhe.ibm.com`.
- **GitHub Rate Limiting:** If `getLatestGo` returns an empty string or error, you may have temporarily exceeded GitHub's unauthenticated API rate limit (60 requests/hour).
- **XML Parsing Fallback:** If `yq` is not installed, the script falls back to `awk`/`sed` parsing for `pom.xml` and `server.xml`, which may misread non-standard formatted XML files. Installing `yq` is strongly recommended.
