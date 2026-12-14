/*
perfectly translated from the python source into javascript

by https://www.codeconvert.ai/python-to-javascript-converter


*/


class UnknownCTQRSectionType extends Error {
    constructor() {
        super("Unknown CTQR Section Type");
        this.name = "UnknownCTQRSectionType";
    }
}

class NoCTQRHeader extends Error {
    constructor() {
        super("No CTQR Header");
        this.name = "NoCTQRHeader";
    }
}

class DamagedSection extends Error {
    constructor() {
        super("Damaged Section");
        this.name = "DamagedSection";
    }
}


class Type {
    constructor(sectionType, binary) {
        this.type = sectionType;
        this.binary = binary;
    }
}


class Types {
    static types = {
        "AN": new Type("AN", false),  // The Article number of a part
        "UI": new Type("UI", false),  // unique ID for part identification
        "TS": new Type("TS", true),    // Unix signed 32 bit UTC timestamp stored as Big Endian
        "CH": new Type("CH", false),  // part charge number
        "PN": new Type("PN", false),  // part number
        "SN": new Type("SN", false),  // serial number
        "SC": new Type("SC", false),  // supplier code
        "SP": new Type("SP", false),  // storage place
        "QT": new Type("QT", false),  // Quantity of parts in a package
        "JO": new Type("JO", false),  // Location ID to assign a 'job' to a device
        "TY": new Type("TY", false),  // Device type identifier for production machines
        "US": new Type("US", true),    // Part Usage as packed usage
        "VIN": new Type("VIN", false)  // Vehicle Identification number
    };

    static type(sectionType) {
        if (!(sectionType in Types.types)) {
            throw new UnknownCTQRSectionType(`Unknown ${sectionType} section type`);
        }
        return Types.types[sectionType];
    }
}

class Section {
    /**
     * holds the data of one section
     */

    constructor(sectionType, data, version, base64 = false) {
        this.bytes = new Uint8Array();
        this.version = version;
        sectionType = Types.type(sectionType);
        let lengthHeader = [];
        let zeroByte = new Uint8Array(1);
        this.type = sectionType;

        let dataToAdd;
        if (sectionType.binary) {
            if (base64) {
                this.data = btoa(data);
                dataToAdd = data;  // we need this temporary data for string data: Add them as bytes to .bytes, but store them as string
                zeroByte[0] = 0;
            } else {
                let length = data.length;
                if (length === 0) {
                    lengthHeader.push(0);
                } else {
                    let isLowestDigit = true;
                    while (length > 0) {
                        let rest = length % 128;
                        length = Math.floor(length / 128);
                        if (!isLowestDigit) {  // some more bytes to come
                            rest |= 128;  // set bit 8
                        }
                        isLowestDigit = false;
                        lengthHeader.push(rest);
                    }
                }
                lengthHeader.reverse();
                this.data = data;
                dataToAdd = data;  // we need this temporary data for string data: Add them as bytes to .bytes, but store them as string
            }
        } else {
            this.data = data;
            dataToAdd = new TextEncoder().encode(data);  // we need this temporary data for string data: Add them as bytes to .bytes, but store them as string
            zeroByte[0] = 0;
        }
        // create the full data
        this.bytes = new Uint8Array([
            ...new TextEncoder().encode(this.type.type),
            ...new TextEncoder().encode(this.version.toString()),
            ...new TextEncoder().encode(":"),
            ...lengthHeader,
            ...dataToAdd,
            ...zeroByte
        ]);
    }

    size() {
        return this.bytes.length;
    }
}



class CTQR {
    constructor(qrcode_raw) {
        this.qrcode_raw = qrcode_raw;
        this.sections = []
        if (qrcode_raw) {
            this.decode(qrcode_raw, false)
        }
    }

    add(section) {
        this.sections.push(section);
        let length = 0;
        for (const section of this.sections) {
            length += section.size();
        }
        return length;
    }

    decode(qrcode_raw, base64 = false) {
        let success = false;
        if (qrcode_raw.length < 5) {
            throw new NoCTQRHeader("No CTQR Header");
        }
        if (String.fromCharCode(...qrcode_raw.slice(0, 2)) !== "CT") {
            throw new NoCTQRHeader("No CTQR Header");
        }
        // remove id
        qrcode_raw = qrcode_raw.slice(2);
        let pos = 0;
        while (qrcode_raw.length > 0 && pos < qrcode_raw.length) {
            pos = 0;
            while (pos < qrcode_raw.length && /^[A-Z]$/.test(String.fromCharCode(qrcode_raw[pos]))) {
                pos++;
            }
            let section_type = String.fromCharCode(...qrcode_raw.slice(0, pos));
            qrcode_raw = qrcode_raw.slice(pos);
            pos = 0;
            while (pos < qrcode_raw.length && /^[0-9]$/.test(String.fromCharCode(qrcode_raw[pos]))) {
                pos++;
            }
            let version = parseInt(String.fromCharCode(...qrcode_raw.slice(0, pos)));
            if (String.fromCharCode(qrcode_raw[pos]) !== ":") {
                throw new DamagedSection("Damaged section header");
            }
            qrcode_raw = qrcode_raw.slice(pos + 1);
            pos = 0;
            try {
                section_type = Types.type(section_type);
                let data;
                if (!section_type.binary || base64) {  // the section is a string
                    while (pos < qrcode_raw.length && qrcode_raw[pos] !== 0) {  // searching for terminating 0x0 byte
                        pos++;
                    }
                    data = String.fromCharCode(...qrcode_raw.slice(0, pos));
                    qrcode_raw = qrcode_raw.slice(pos + 1);
                    pos = 0;
                } else {  // it's binary
                    // try to read the length header
                    let length = 0;
                    let read_header = true;
                    while (read_header) {
                        let act_byte = qrcode_raw[pos];
                        read_header = (act_byte & 128) !== 0;
                        act_byte &= 127;  // remove bit 8, if any
                        length = length * 128 + act_byte;
                        pos++;
                    }
                    data = qrcode_raw.slice(pos, pos + length);
                    qrcode_raw = qrcode_raw.slice(pos + length);
                    pos = 0;
                }
                let section = new Section(section_type.type, data, version, base64);
                this.add(section);
            } catch (error) {
                qrcode_raw = null;  // break the loop, because data is corrupt
            }
        }
    }

    find(section_type, min_version = 0, max_version = 0) {
        for (let section of this.sections) {
            if (min_version > section.version) {
                continue;
            }
            if (max_version !== 0 && section.version > max_version) {
                continue;
            }
            if (section.type.type === section_type) {
                return section;
            }
        }
    }

    find_all(section_type, min_version = 0, max_version = 0) {
        let result = [];
        for (let section of this.sections) {
            if (min_version > section.version) {
                continue;
            }
            if (max_version !== 0 && section.version > max_version) {
                continue;
            }
            if (section.type.type === section_type) {
                result.push(section);
            }
        }
        return result;
    }

    dump() {
        let result = ""
        for (const section of this.sections) {
            if (section.type.binary) {
                if (section.type.type === "TS") {
                    // const ts = BigInt("0x" + section.data.toString('hex')); // Assuming section.data is a Buffer
                    let ts = 0;
                    for (let i = 0; i < section.data.length; i++)
                        ts = (ts * 256) + section.data[i];
                    const timeString = new Date(Number(ts) * 1000).toISOString().slice(0, 19).replace('T', ' ');
                    let output = `UTC Time stamp: ${timeString}`
                    console.log(output);
                    result += output + "<br>"
                } else {
                    let output = `${section.type.type} - binary content`
                    console.log(output);
                    result += output + "<br>"
                }
            } else {
                let output = `${section.type.type} - ${section.data}`
                console.log(output);
                result += output + "<br>"
            }
        }
        return result
    }

}