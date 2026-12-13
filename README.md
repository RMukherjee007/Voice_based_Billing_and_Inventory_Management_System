# Voice_based_Billing_and_Inventory_Management_System

A voice-first billing counter for small kirana stores. Theme: **Livelihoods and small business**. Bills, product quantities and the dashboard use a device-local ledger.

## Start

From the project root:

```sh
docker compose up
```

Open **http://localhost:3000** and allow microphone access. With Docker and Compose installed and this project copied onto the machine, you can disconnect the internet **before** running the command for the first time. The build copies a bundled Linux server and the complete web and voice assets into an empty image. It works on Intel/AMD64 and ARM64 Docker hosts. A USB drive can carry the project to a shop with no internet. Use a recent browser with WebAssembly, microphone and IndexedDB support.

With Node.js already installed, `npm start` also serves the complete counter offline. Run `npm test` for regression and voice-pack integrity checks. Neither command needs an npm install. A maintainer rebuilding the bundled server executables can run `sh offline-server/build.sh` with Go installed.

## Try the reference transaction

Use a fresh browser profile for the initial sample inventory. You can speak commands using **Start recording**, followed by **Stop recording**. The counter applies clear orders directly to the draft. The voice guide lists examples. All confirmed transactions affect this browser's ledger.

1. Say **Receive 30 Parle-G at 10**, then **Confirm delivery**.
2. Say **Teen Parle-G aur aadha kilo cheeni**. The draft total should be ₹55.
3. Say **Parle-G do kar do**. Check that the draft now totals ₹45.
4. Say **Bill pakka**. Ask **Parle-G kitne bache?** The balance should be 28 pieces.
5. Say **Aaj ka hisaab batao**. The Sales view should show one ₹45 bill. Reload to verify persistence.

On a fresh counter, say **two kilo sugar** in English or **do kilo sugar** with Hindi / Hinglish selected. Each should add 2 kg of Sugar at ₹50/kg.

Use **New product** to start guided voice catalog entry. Choose Stock to receive quantities or add products manually. Quick items provide one-tap entry when the counter is noisy. Tap a quantity on the bill to edit it, or use × to remove the line.

## Voice, storage and offline operation

Click **Start recording**, allow microphone access, and say a command. The button stays on **Stop recording** through pauses. Click it again to finish. Live captions start once the browser loads the bundled model into memory. The microphone is released when you stop, and the counter transcribes the entire recording before acting. Audio stays in browser memory. Both English and Hindi/Hinglish use the same local multilingual Whisper model. Replies are silent by default. Enable **Speak replies aloud** in the voice guide to use an installed system voice for the chosen language when available. The result always appears on screen.

**First use on the shop computer.** All model weights, tokenizer files, Transformers.js and the WebAssembly runtime ship in this project. The local server supplies them even to a fresh browser with an empty cache. The voice pack is about 100 MB (95 MiB). Microphone access requires localhost or HTTPS.

**Reopening without the local server.** On the first visit, the browser also saves the counter and voice files for use away from the server. Wait for **Ready offline** before disconnecting from the server. You can then reopen the same address in the same browser profile and start speaking, even if you never recorded during setup. If browser storage fills up, keep the local server running. Clearing site data or using a new profile requires loading the files again and clears access to the previous profile’s ledger. A phone using a public URL must receive the site once over HTTPS before it can reopen it in airplane mode.

**Reproduce the offline check.** Copy the project to a computer with Docker installed, turn off its internet connection, and run `docker compose up --build`. Open the counter in a fresh browser profile and record “two kilo sugar.” Expect a ₹100 draft. For a separate test, wait for **Ready offline**, stop the container, then reload the same address with the internet still off. Confirm the sale and check that Sugar shows 3 kg and Sales shows ₹100 after another reload.

The bundled voice files come from [Xenova’s multilingual Whisper base conversion at revision 64da572](https://huggingface.co/Xenova/whisper-base/tree/64da57285918e20ea79ea5c88eed7197933abaa8) and [Transformers.js 2.17.2](https://www.npmjs.com/package/@xenova/transformers/v/2.17.2), which uses ONNX Runtime Web 1.14.0. The corresponding license files are included beside the model and runtime. The bundled Linux server was built with Go 1.27.4 using the source in `offline-server/`.

### Speaking naturally at the counter

- “Two packets of Maggi, sorry make that three” adds three packets. After a single-item entry, “Actually make that two” changes that line.
- “Bill mein do packet Maggi add kar do” adds two packets to the existing draft. “Stock mein teen packet Maggi daal do” prepares a delivery.
- “Two hundred and fifty grams of sugar” and “ढाई किलो चीनी” use the catalog's kilogram price. If the counter asks how much, reply with the quantity and unit. It retains the rest of the basket.
- “How much sugar do we have?” checks stock. “Add two kilos of sugar to stock” prepares a delivery for confirmation. On the Stock screen, a single spoken item and quantity also prepare a delivery.
- In **Stock → Voice names**, save local names or a recurring transcript spelling for any product. Shared names prompt an item choice.

For an unclear shop command, the browser can decode the recording again in Hindi and English. For short clips, it supplies names from this shop's catalog to the decoder. The counter compares alternative readings against the catalog and any items it already understood. It displays the proposed quantities for confirmation before applying a recovered order. Say **yes** or **no**, tap a choice, or repeat the command. An unclear reply leaves the choice available. Long or noisy recordings and unfamiliar brand names can still need clarification.
