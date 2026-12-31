# Security

Please report security problems privately through GitHub: open the repository's **Security** tab and
choose **Report a vulnerability**. Don't open a public issue for them.

Inkling is a proof of concept and is not hosted yet, so the main concerns are the model service's HTTP
API (`inkling/server.py`) and anything that downloads files (`web/scripts/fetch-data.mjs`).
