# CTQR - The ConTainer QR- Code

For historical reasons from the time as simple 1D- barcodes just provided small contents limited in size, it's still common in production environments that barcodes do just contain one single information. In a worst case this might end in situations where the operator needs to find and scan different barcodes on different places on an object which different scanners for different applications. This is not only time consuming but it might also cause errors, as a number on a barcode is mostly just a number, so different barcodes can easily mixed up during handling.

## The way out - a data collection inside a single QR Code

CTQR puts a set of different data inside a single QR-Code (or RFID- tag) in a variable mix. Each data has its own identifier and it's independent from each other.

When then a ctqr capable barcode reader reads the data set, each application can pick its dedicated information it is looking for, not disturbed by some other data for other applications.

## Software- Support

(documentation still under construction)

Softwarewise CTQR acts on top of proven QRCode reading and writing libraries.

In the subfolders there are examples in python, javascript and php to use qtcr in own applications.

There's also a Json-RestAPI service online with provides ready generated QRcode images to support label printing tasks. (Actual only as POST requests, GET requests coming soon)

An [online demo](https://tadocha.com/ctqr/index.html) of how to generate CTQR codes and to scan them straight from your camera supported device can be found [here](https://tadocha.com/ctqr/index.html)

## How to Integrate a CTQR Barcode scanner into your own web application

Many industrial applications like ERP systems runs as web applications on the operators mobile devices. Such applications often have to fill a whole bunch of input fields by scanning labels.

Instead of searching and scanning them all one after the other, CTQR offers the unique choice to scan all fields in one go with only little changes to your web pages. This reader not only works for CTQR codes, but also for almost any qrcode.

To integrate the QRCode reader into your application, just do these four steps

### include the Libraries

On the usual place in the page heading, load the scripts

```
<html>

<head>
    ...
    <title>CT QR Code Reader</title>
    <script src="ctqr.js"></script>
    <!-- jsQR library for QR code scanning from https://github.com/cozmo/jsqr-->
    <script src="https://cdn.jsdelivr.net/npm/jsqr@1.0.0/dist/jsQR.min.js"></script>
    ...

```

### place the scanner UI element somewhere on the page
The scanner will show a camera picture and start/stop - button, when activated. With the

     <div ctqr-include-html="ctqr_inject.html"></div>

you'll define the position, where the camera view will appear. You can define your own UI appearance by adjust the `ctqr_inject.html`style settings.

### start the scanner handling
At the end of the page, activate the process with 

    <script src="ctqr_inject.js"></script>
    </html>

### mark your input fields as "scanable"

To let your `input` fields been filled out by the scanner, add the class `ctqr` and a field type attribute `ctqrid` to your `input` element

    <input type="text" class="ctqr" ctqrid="AN">

where here the field will be filled with the value of the `AN`(Article Number) data from within the qrct qrcode.

If the `ctqrid` is missing, then that field acts as a normal barcode reader which takes the full data as been read from the QRcode.

You can have as many fields on a page as you like.


*Please also notice*, that you can easily place (depending on your UI toolbox) the import of the scipts on *every* page of your application. That would ease the implementation in your app. This import simply does not have any effect if there are no `ctqr` class elements on that page. Only if some ctqr class input elements are found, the scan buttons appear.

A [life demo](https://tadocha.com/ctqr/ctqr_inject_test.html) of such a 'injected' webpage can be found [here](https://tadocha.com/ctqr/ctqr_inject_test.html)

# The Container QRCode Specification (CTQR)

The ctqr format is a container format, which means that a QR oder RFID can contain one or multiple sections of data. 

Each of this section can either be a string (utf8) or binary data. RFID wont have binary data as such, here binary sections are encoded in base64 and stored as string too.

The first  two chars of the whole array always must be 'CT' as identifier (the header)

Then the first section starts with the section type, a short acronym as alphabetic characters.

Then the version of that type follows as ascii digits.

A ':' separates the end of version from the begin of the section data.


Depending of the section type, the data is either a utf8 string or binary (sometimes coded as base64, depending on the data source)

If it is a string, then it is 0- terminated

If it is binary, then it's length is coded in the leading bytes as a sequence of bytes, where bit 0-6 are used as value and bit 7 is used to indicate further length bytes. If the 7th bit is not set, than that byte is the last byte of the length. If the 7th bit is set, then the other 7 bit are taken as value, the result is multiplied by 128 and the loop repeats with the next byte, as long as the last byte (without the 7th bit been set) is reached.

binaries can also stored as base64 strings, which is mainly need for NDEF NFC tags, as NDEF 'text' does not support binary data

That finally gives the following structure:

Total bytes:

HEADER SECTION1 [,SECTION2,..,SECTIONx] 

HEADER : 'CT'

SECTION:

|   Me    | Type of content |
| :-----: | :-------------: |
|  TYPE   |     [A-Z]+      |
|   VER   |     [0-9]+      |
|   SEP   |   [. \|:\|#]    |
| CONTENT |    see below    |

SEP:

Actual just : is used, the others are for further extensions


CONTENT:

Either
1) String (0-terminated)
2) Binary (whith length header, see above)
3) Binary as base-64 string (0-terminated)

## Specials

The ''TS'' section (Timestamp) is a 4 byte signed UTC unix timestamp, stored as big endian.

