
//Create camera elements

function includeHTML(do_init) {
    var z, i, elmnt, file, xhttp;
    /* Loop through a collection of all HTML elements: */
    z = document.getElementsByTagName("*");
    for (i = 0; i < z.length; i++) {
        elmnt = z[i];
        /*search for elements with a certain atrribute:*/
        file = elmnt.getAttribute("ctqr-include-html");
        if (file) {
            /* Make an HTTP request using the attribute value as the file name: */
            xhttp = new XMLHttpRequest();
            xhttp.onreadystatechange = function () {
                if (this.readyState == 4) {
                    if (this.status == 200) { elmnt.innerHTML = this.responseText; }
                    if (this.status == 404) { elmnt.innerHTML = "Page not found."; }
                    /* Remove the attribute, and call this function once more: */
                    elmnt.removeAttribute("ctqr-include-html");
                    do_init();
                }
            }
            xhttp.open("GET", file, true);
            xhttp.send();
            /* Exit the function: */
            return;
        }
    }
}

let videobox = null;
let video = null;
let canvas = null;
let qrContent = null;
let loadingMessage = null;
let errorMessage = null;
let noCameraMessage = null;
let startButton = null;
let stopButton = null;


function do_init() {
    // Get references to DOM elements
    videobox = document.getElementById('videobox');
    video = document.getElementById('video');
    canvas = document.getElementById('canvas');
    qrContent = document.getElementById('qrContent');
    loadingMessage = document.getElementById('loadingMessage');
    errorMessage = document.getElementById('errorMessage');
    noCameraMessage = document.getElementById('noCameraMessage');
    startButton = document.getElementById('startButton');
    stopButton = document.getElementById('stopButton');
    ctx = canvas.getContext('2d', { willReadFrequently: true }); // Optimize for frequent reads


    // Event Listeners
    startButton.addEventListener('click', startCamera);
    stopButton.addEventListener('click', stopCamera);

    // Initial state: ensure stop button is disabled on load
    document.addEventListener('DOMContentLoaded', () => {
        stopButton.disabled = true;
        startButton.disabled = false;
    });

    console.log("Inject is active")

}

const targetClass = "ctqr";

const inputs = document.querySelectorAll(`input.${CSS.escape(targetClass)}`);

if (inputs.length === 0) {
    console.log(`No input elements with class '${targetClass}' found.`);
} else {
    console.log(`Found ${inputs.length} input element(s) with class '${targetClass}'.`);

    includeHTML(do_init);
}

/*
inputs.forEach((input) => {
    const button = document.createElement("button");
    button.type = "button"; // Prevents accidental form submission
    button.textContent = "Fill";

    button.addEventListener("click", () => {
        input.value = fillValue;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    input.insertAdjacentElement("afterend", button);
});
*/

let scanning = false; // Flag to control the scanning loop
let stream = null; // To hold the media stream

/**
 * Displays a message in a custom alert box.
 * @param {string} message - The message to display.
 * @param {string} type - 'error' or 'info'.
 */
function showMessage(message, type = 'info') {
    // errorMessage.classList.add('hidden');
    // noCameraMessage.classList.add('hidden');
    errorMessage.style.display = "none";
    noCameraMessage.style.display = "none";

    if (type === 'error') {
        errorMessage.textContent = message;
        //errorMessage.classList.remove('hidden');
        errorMessage.style.display = "";

    } else { // type === 'info' or default
        noCameraMessage.textContent = message;
        //noCameraMessage.classList.remove('hidden');
        noCameraMessage.style.display = "";
    }
}

/**
 * Hides all custom alert boxes.
 */
function hideMessages() {
    //errorMessage.classList.add('hidden');
    //noCameraMessage.classList.add('hidden');
    errorMessage.style.display = "none";
    noCameraMessage.style.display = "none";
}

/**
 * Starts the camera stream and begins QR code scanning.
 */
async function startCamera() {
    hideMessages(); // Clear any previous messages
    //loadingMessage.classList.remove('hidden'); // Show loading spinner
    loadingMessage.style.display = ""; // Show loading spinner
    videobox.style.display = "";
    qrContent.textContent = 'Scanning for QR code...';
    startButton.disabled = true;
    stopButton.disabled = true;
    // Clear previous QR code content
    inputs.forEach((input) => {
        input.value = "";

    });

    try {
        // Request camera access
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); // Prefer rear camera
        video.srcObject = stream;
        video.setAttribute('playsinline', true); // Required for iOS
        await video.play();

        // Set canvas dimensions to match video
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        //loadingMessage.classList.add('hidden'); // Hide loading spinner
        loadingMessage.style.display = "none"; // Hide loading spinner
        scanning = true;
        requestAnimationFrame(tick); // Start the scanning loop
        stopButton.disabled = false;
    } catch (err) {
        //loadingMessage.classList.add('hidden'); // Hide loading spinner
        loadingMessage.style.display = "none"; // Hide loading spinner
        startButton.disabled = false;
        console.error('Error accessing camera:', err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            showMessage('Camera access denied. Please grant camera permissions in your browser settings.', 'error');
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            showMessage('No camera found. Please ensure a camera is connected.', 'error');
        } else {
            showMessage(`An error occurred: ${err.message}. Please try again.`, 'error');
        }
        qrContent.textContent = 'Failed to start camera.';
    }
}

/**
 * Stops the camera stream and scanning process.
 */
function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop()); // Stop all tracks in the stream
        video.srcObject = null;
        stream = null;
    }
    scanning = false;
    // qrContent.textContent = 'Scan a QR code to see its content here.';
    startButton.disabled = false;
    stopButton.disabled = true;
    videobox.style.display = "none";

    hideMessages(); // Clear any messages when stopping
}

/**
 * The main scanning loop. Draws video frames to canvas and attempts to decode QR codes.
 */
function tick() {
    if (!scanning) {
        return; // Stop if scanning is no longer active
    }

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
        // Resize canvas if video dimensions change (e.g., orientation change)
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height); // Draw video frame to canvas
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        try {
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert', // Improve performance by not trying inversion
            });

            if (code && code.binaryData.length > 0) {
                ctqr = null
                var is_ctqr = false
                var ok_to_stop = false
                if (code.binaryData.length > 4) {
                    try { // Attempt to parse as CTQR
                        ctqr = new CTQR(code.binaryData)
                        is_ctqr = true
                        if (ctqr.sections.length > 0) {

                            qrContent.innerHTML = ctqr.dump()
                        } else {
                            qrContent.textContent = code.data;
                        }
                    } catch (e) {
                        console.error("Failed to parse CTQR:", e);
                    }
                } else {
                    qrContent.textContent = 'No QR code detected. Keep scanning...';
                }
                inputs.forEach((input) => {
                    const ctqrid = input.getAttribute("ctqrid")
                    if (ctqrid && is_ctqr && ctqr.sections.length > 0) {
                        ctqr.sections.forEach((section, index) => {
                            if (section.type.type === ctqrid) {
                                input.value = section.data;
                                ok_to_stop = true; // Stop scanning after a successful read
                            }
                        }
                        )
                    }
                    if (ctqrid == null && code.data && !is_ctqr) { // If no ctqrid is found, handle the content as a normal QR code
                        input.value = code.data;
                        ok_to_stop = true; // Stop scanning after a successful read
                    }
                    if (ctqrid == "debug") { // If debug rid is specified, fill with the raw QR code data
                        input.value = code.data;
                    }
                })
                if (ok_to_stop) { // Stop scanning after a successful read
                    stopCamera();
                }
            }
        }
        catch (error) {
            console.error(error);
        }
    }
    requestAnimationFrame(tick); // Continue the loop
}

