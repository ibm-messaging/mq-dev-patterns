# Tools directory
This directory contains some tools to help with maintenance of the repo.

Scripts in here might require editing for specific tests or for looking at particular directories. But they give a good
starting point.

* [checkVer.sh](checkVer.sh) - Looks at many of the configuration files to see where they have outdated MQ prerequisites or descriptions. See [checkVer.md](checkVer.md) for setup and execution instructions.
* [linter.sh](linter.sh) - Runs some linting operations across Python code. Has hardcoded directories of where to look. See [linter.md](linter.md) for virtual environment setup and execution instructions.
