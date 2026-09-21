<?php
// Set the content-type header to application/json
header('Content-Type: application/json');

/* qrcode generation library from 

https://github.com/psyon/php-qrcode

MIT License

other code made by Gemini 

*/
require_once('qrcode.php');



// --- JSON-RPC Server Logic ---

// Function to generate a JSON-RPC 2.0 success response
function jsonRpcSuccess($id, $result)
{
    return json_encode([
        'jsonrpc' => '2.0',
        'result' => $result,
        'id' => $id
    ]);
}

// Function to generate a JSON-RPC 2.0 error response
function jsonRpcError($id, $code, $message, $data = null)
{
    $error = [
        'code' => $code,
        'message' => $message
    ];
    if ($data !== null) {
        $error['data'] = $data;
    }
    return json_encode([
        'jsonrpc' => '2.0',
        'error' => $error,
        'id' => $id
    ]);
}

// Read the raw POST data
$input = file_get_contents('php://input');
$request = json_decode($input, true);

// Initialize response variables
$response = '';
$requestId = null; // Default to null for parse errors

// Validate the JSON-RPC request structure
if (json_last_error() !== JSON_ERROR_NONE) {
    // Parse error
    $response = jsonRpcError(null, -32700, 'Parse error', 'Invalid JSON was received by the server.');
} elseif (!isset($request['jsonrpc']) || $request['jsonrpc'] !== '2.0' || !isset($request['method'])) {
    // Invalid Request
    $requestId = isset($request['id']) ? $request['id'] : null;
    $response = jsonRpcError($requestId, -32600, 'Invalid Request', 'The JSON sent is not a valid Request object.');
} else {
    // Valid request, proceed with method dispatch
    $method = $request['method'];
    $params = isset($request['params']) ? $request['params'] : [];
    $requestId = isset($request['id']) ? $request['id'] : null;

    switch ($method) {
        case 'getImage':
            /* // --- Generate a simple SVG image ---
            $svgContent = '
                <svg width="600" height="400" xmlns="http://www.w3.org/2000/svg">
                  <rect width="600" height="400" fill="#4CAF50"/>
                  <circle cx="300" cy="200" r="100" fill="#FFEB3B"/>
                  <text x="300" y="215" font-family="Arial, sans-serif" font-size="40" fill="#FFFFFF" text-anchor="middle" dominant-baseline="middle">
                    Hello from PHP!
                  </text>
                </svg>';

            // Base64 encode the SVG content
            $base64Image = base64_encode($svgContent);

            // Return the base64 encoded image and its mime type
            $result = [
                'mimeType' => 'image/svg+xml',
                'data' => $base64Image
            ]; */
            // evaluate the params to get the sections
            $data = 'CT';
            if (!isset($params['sections']) || !is_array($params['sections'])) {
                $response = jsonRpcError($requestId, -32602, 'Invalid params', 'The params should contain a "sections" array.');
                break;
            }
            foreach ($params['sections'] as $section) {
                // Assuming each section has a 'i' property
                if (isset($section['category']) && $section['category'] !== '' && isset($section['value']) && $section['value'] !== '') {
                    // Append the section data to the $data string
                    $data .= $section['category'] . ":" . $section['value'] . chr(0);
                }
                /* else {
                    // If a section is missing required properties, return an error
                    $response = jsonRpcError($requestId, -32602, 'Invalid params', 'Each section must have "category" and "value" properties.');
                    break 2; // Exit both loops
                } */
            }
            // create A timestamp
            if (isset($params['timestamp']) && $params['timestamp']) {
                $this_time = time();
                $time_string = "";
                while ($this_time > 0) {
                    $rest = $this_time % 256;
                    $time_string = chr($rest) . $time_string;
                    $this_time = (int) ($this_time / 256);
                }
                while(strlen($time_string) < 4) {
                    $time_string = chr(0) . $time_string; // Pad with zeroes if less than 4 bytes
                }
                $time_string = chr(4) . $time_string; // add length header
                $data .= 'TS1:' . $time_string;
            }
            // create a QR code from the data
            // Initialize the QRCode generator with the data
            // and options
            // Note: The "s" option is set to "qr" to specify QR code generation
            // You can adjust the options as needed;


            $generator = new QRCode($data, ["s" => "qr"]);
            $image = $generator->render_image();
            ob_start();
            // Render the image as PNG
            imagepng($image);
            $pngContent = ob_get_contents();
            ob_end_clean();
            // Base64 encode the PNG content
            $base64Image = base64_encode($pngContent);
            imagedestroy($image);
            // Return the base64 encoded image and its mime type
            $result = [
                'mimeType' => 'image/png',
                'data' => $base64Image
            ];
            $response = jsonRpcSuccess($requestId, $result);
            break;

        // You can add more methods here if needed
        // case 'anotherMethod':
        //     // ... logic for another method
        //     break;

        default:
            // Method not found
            $response = jsonRpcError($requestId, -32601, 'Method not found', 'The method does not exist / is not available.');
            break;
    }
}

// Output the JSON response
echo $response;

?>