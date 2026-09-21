# The Container QRCode Specification (CTQR)

To get the most out of a QRCode, this approach uses an self defined data structure to put as much data as possible into a qrcode, which can then be used for different purposes.

As the input data is simular, this spec is also valid for RFID/NFC tags.

This repository contains the specification and the tools to generate and read such QRCodes

## Data Container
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

## Software Support
The attached ctqr python library provides a library and a sample file (test.py) for an easy creation and decoding of CT QR- Codes
