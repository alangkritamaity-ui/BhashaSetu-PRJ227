
const $ = id => document.getElementById(id);

async function getResult(response) {
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
    }

    return data;
}

$("translateBtn").addEventListener("click", async () => {
    $("textStatus").textContent = "Translating...";

    try {
        const data = await getResult(await fetch("/api/translate", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                text: $("sourceText").value,
                source: $("source").value,
                target: $("target").value
            })
        }));

        $("translatedText").value = data.translated;
        $("textStatus").textContent = "Translation completed.";
    } catch (error) {
        $("textStatus").textContent = error.message;
    }
});

$("copyBtn").addEventListener("click", async () => {
    const text = $("translatedText").value;

    if (!text) {
        $("textStatus").textContent = "Translate some text first.";
        return;
    }

    try {
        await navigator.clipboard.writeText(text);
        $("textStatus").textContent = "Translation copied.";
    } catch {
        $("textStatus").textContent =
            "Select the translation and copy it manually.";
    }
});

$("speakBtn").addEventListener("click", () => {
    const text = $("translatedText").value;

    if (!text) {
        $("textStatus").textContent = "Translate some text first.";
        return;
    }

    if (!("speechSynthesis" in window)) {
        $("textStatus").textContent =
            "Speech is not supported in this browser.";
        return;
    }

    const languages = {
        en: "en-US",
        kn: "kn-IN",
        ta: "ta-IN",
        te: "te-IN",
        hi: "hi-IN",
        ml: "ml-IN",
        es: "es-ES",
        fr: "fr-FR"
    };

    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = languages[$("target").value]
        || $("target").value;

    speechSynthesis.cancel();
    speechSynthesis.speak(speech);
});

$("fileBtn").addEventListener("click", async () => {
    const file = $("documentFile").files[0];

    if (!file) {
        $("fileStatus").textContent = "Choose a document first.";
        return;
    }

    const form = new FormData();
    form.append("file", file);
    form.append("source", $("source").value);
    form.append("target", $("target").value);

    $("fileStatus").textContent = "Uploading and translating...";

    try {
        const data = await getResult(await fetch(
            "/api/translate-file",
            {method: "POST", body: form}
        ));

        $("fileOriginal").value = data.original;
        $("fileTranslated").value = data.translated;
        $("fileStatus").textContent = "Document translated.";
    } catch (error) {
        $("fileStatus").textContent = error.message;
    }
});

$("downloadBtn").addEventListener("click", () => {
    const text = $("fileTranslated").value;

    if (!text) {
        $("fileStatus").textContent =
            "Translate a document first.";
        return;
    }

    const blob = new Blob([text], {
        type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "translated-document.txt";
    link.click();

    URL.revokeObjectURL(url);
});

$("imageFile").addEventListener("change", () => {
    const file = $("imageFile").files[0];

    if (file) {
        $("preview").src = URL.createObjectURL(file);
        $("preview").hidden = false;
        $("imageResult").textContent = "";
    }
});

$("classifyBtn").addEventListener("click", async () => {
    const file = $("imageFile").files[0];

    if (!file) {
        $("imageStatus").textContent = "Choose an image first.";
        return;
    }

    const form = new FormData();
    form.append("image", file);

    $("imageStatus").textContent =
        "Analyzing image. First use may take several minutes...";

    try {
        const data = await getResult(await fetch(
            "/api/classify-image",
            {method: "POST", body: form}
        ));

        const result = $("imageResult");
        result.replaceChildren();

        const heading = document.createElement("h3");
        heading.textContent =
            `Likely result: ${data.label} (${data.score}%)`;
        result.appendChild(heading);

        const list = document.createElement("ul");

        data.predictions.forEach(item => {
            const li = document.createElement("li");
            li.textContent =
                `${item.label}: ${(item.score * 100).toFixed(1)}%`;
            list.appendChild(li);
        });

        result.appendChild(list);

        const note = document.createElement("p");
        note.textContent = data.note;
        result.appendChild(note);

        $("imageStatus").textContent = "Analysis completed.";
    } catch (error) {
        $("imageStatus").textContent = error.message;
    }
});
