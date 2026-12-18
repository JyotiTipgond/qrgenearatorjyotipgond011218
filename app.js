const urlForm = document.querySelector("#urlForm");
const urlInput = document.querySelector("#urlInput");
const statusMessage = document.querySelector("#statusMessage");
const qrPlaceholder = document.querySelector("#qrPlaceholder");
const qrOutput = document.querySelector("#qrOutput");
const scanCaption = document.querySelector("#scanCaption");
const downloadPngButton = document.querySelector("#downloadPng");
const downloadSvgButton = document.querySelector("#downloadSvg");
const copyButton = document.querySelector("#copyButton");
const clearButton = document.querySelector("#clearButton");

let generatedUrl = "";
let generatedSvg = "";

qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];

function showMessage(message, type) {
  statusMessage.textContent = message;
  statusMessage.dataset.type = type;
}

function clearGeneratedCode() {
  generatedUrl = "";
  generatedSvg = "";
  qrOutput.replaceChildren();
  qrOutput.hidden = true;
  qrPlaceholder.hidden = false;
  scanCaption.hidden = true;
  downloadPngButton.disabled = true;
  downloadSvgButton.disabled = true;
  copyButton.disabled = true;
}

function validateUrl(value) {
  if (!value) {
    return { error: "Enter a URL to generate your QR code." };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(value);
  } catch {
    return { error: "That URL doesn't look right. Check it and try again." };
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol) || !parsedUrl.hostname) {
    return { error: "Enter a valid website address starting with http:// or https://." };
  }

  return { url: parsedUrl.href };
}

function downloadFile(blob, filename) {
  const fileUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = fileUrl;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
}

function createPngBlob(svgMarkup) {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(svgUrl);
      const canvas = document.createElement("canvas");
      const size = 1024;
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");

      if (!context) {
        reject(new Error("Your browser couldn't prepare the PNG image."));
        return;
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);
      context.drawImage(image, 0, 0, size, size);
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Your browser couldn't create the PNG image."));
        }
      }, "image/png");
    };

    image.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error("The QR code image couldn't be prepared for download."));
    };

    image.src = svgUrl;
  });
}

urlForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearGeneratedCode();

  const result = validateUrl(urlInput.value.trim());
  if (result.error) {
    showMessage(result.error, "error");
    urlInput.setAttribute("aria-invalid", "true");
    urlInput.focus();
    return;
  }

  urlInput.removeAttribute("aria-invalid");

  try {
    const qrCode = qrcode(0, "M");
    qrCode.addData(result.url);
    qrCode.make();
    generatedSvg = qrCode.createSvgTag(8, 4, {
      text: `QR code for ${result.url}`,
      id: "qr-code-description",
    });
    generatedUrl = result.url;
    qrOutput.innerHTML = generatedSvg;
    qrOutput.hidden = false;
    qrPlaceholder.hidden = true;
    scanCaption.hidden = false;
    downloadPngButton.disabled = false;
    downloadSvgButton.disabled = false;
    copyButton.disabled = false;
    showMessage("Your QR code is ready to share.", "success");
  } catch (error) {
    clearGeneratedCode();
    const message = String(error).includes("code length overflow")
      ? "That URL is too long for a QR code. Try a shorter link."
      : "We couldn't generate a QR code for that URL. Please try another.";
    showMessage(message, "error");
  }
});

urlInput.addEventListener("input", () => {
  clearGeneratedCode();
  statusMessage.textContent = "";
  delete statusMessage.dataset.type;
  urlInput.removeAttribute("aria-invalid");
});

clearButton.addEventListener("click", () => {
  urlInput.value = "";
  clearGeneratedCode();
  statusMessage.textContent = "";
  delete statusMessage.dataset.type;
  urlInput.removeAttribute("aria-invalid");
  urlInput.focus();
});

downloadSvgButton.addEventListener("click", () => {
  if (!generatedSvg) return;
  downloadFile(new Blob([generatedSvg], { type: "image/svg+xml;charset=utf-8" }), "qr-code.svg");
  showMessage("SVG downloaded successfully.", "success");
});

downloadPngButton.addEventListener("click", async () => {
  if (!generatedSvg) return;

  const svgMarkup = generatedSvg;
  downloadPngButton.disabled = true;
  try {
    const pngBlob = await createPngBlob(svgMarkup);
    if (generatedSvg !== svgMarkup) return;
    downloadFile(pngBlob, "qr-code.png");
    showMessage("PNG downloaded successfully.", "success");
  } catch (error) {
    showMessage(error.message, "error");
  } finally {
    downloadPngButton.disabled = !generatedSvg;
  }
});

copyButton.addEventListener("click", async () => {
  if (!generatedUrl) return;

  try {
    await navigator.clipboard.writeText(generatedUrl);
  } catch {
    const temporaryInput = document.createElement("textarea");
    temporaryInput.value = generatedUrl;
    temporaryInput.setAttribute("readonly", "");
    temporaryInput.style.position = "fixed";
    temporaryInput.style.opacity = "0";
    document.body.append(temporaryInput);
    temporaryInput.select();
    const copied = document.execCommand("copy");
    temporaryInput.remove();

    if (!copied) {
      showMessage("Couldn't copy the URL. Please select and copy it manually.", "error");
      return;
    }
  }

  showMessage("URL copied to your clipboard.", "success");
});
