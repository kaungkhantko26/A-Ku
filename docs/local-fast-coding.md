# Local coding on a 16 GB Mac

A Ku supports an explicit Ollama fast coding preset alongside the regular agent model. The preset is for writing, explaining, reviewing and debugging code in chat. It uses an 8,192-token context, a concise coding prompt and no tools. It cannot edit files, run tests or commands, browse, or delegate work. Use the original 32K model for those tasks.

## Setup

With Ollama running and the existing Qwen model installed, run from the repository:

```sh
node --experimental-strip-types scripts/setup-local-fast-coding.mjs qwen2.5-coder:7b-omb-32k
```

This creates `qwen2.5-coder:7b-aku-fast-8k` from the installed weights, pins `num_ctx` to 8192 and temperature to 0.1, and preserves the original model. It refuses to overwrite a different existing preset with the same name. No model download is required.

Install A Ku 0.1.230 or later before selecting the preset. Refresh the Ollama models in A Ku, choose the entry ending in `aku-fast-8k · Chat only`, and start a new conversation. The older app does not apply the lean prompt to this preset. Switch back to the original model when you need agent tools or a larger context. This changes no provider accounts or existing bot assignments.

## Measured results

On the user's 16 GB Mac, Ollama 0.40.26 with Qwen2.5 Coder 7.6B Q4_K_M produced the following warm results on 26 December 2026. Each used the same short coding prompt, concise system prompt, seed 42, temperature 0.1 and 128-token output limit. Both returned 46 tokens.

| Context | Generation rate | Total request time |
| --- | ---: | ---: |
| Original 32K | 25.03 tokens/s | 1.96 seconds |
| Fast preset 8K | 24.49 tokens/s | 2.00 seconds |

There was no demonstrated generation-speed improvement from the smaller context on this short prompt. The preset reduces A Ku's agent instructions and tool overhead; it does not change or train the model's weights. A separate real-provider test through the updated A Ku adapter received a Python function in 0.77 seconds using disposable app data. This is a short-turn check, not a promise about long conversations or a complete desktop benchmark.

To repeat the measurement:

```sh
node --experimental-strip-types scripts/setup-local-fast-coding.mjs qwen2.5-coder:7b-omb-32k --benchmark
node --experimental-strip-types scripts/verify-fast-coding.ts
```

The benchmark reports Ollama's measured token counts and durations. Loading, conversation length, simultaneous inference and memory pressure can change results. A Ku now describes a local wait as model loading or context processing and omits the subscription button for local providers. A wait notice alone is not evidence of a failed request.
