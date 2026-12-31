# ADR-19: Hosting shape

Area: Technology and hosting

**Proposed.** The page on a static host, the model service on a small always-on VM.
- **Limits:** cap the service at 1 core and 4 GB, because the VM runs other services. The server peaked at 2.4 GB on the laptop.
- **Before launch:** make sure the model service receives no cookies from other apps on the same domain. Add rate limits, and check the licences for Gemma, Gemma Scope and the labels.
- **Unknown:** speed on 2 ARM cores. A second VM could cost money.
