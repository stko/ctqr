"""

Library to generate and read CT QR data containers

"""

from base64 import b64encode
import string
import time
import qrcode
import datetime

# https://github.com/adrianschlatter/ppf.datamatrix
# from ppf.datamatrix import DataMatrix
from ctqr.datamatrix_bin import DataMatrix


class UnknownCTQRSectionType(Exception):
    pass


class NoCTQRHeader(Exception):
    pass


class DamagedSection(Exception):
    pass


class Type:

    def __init__(self, section_type: str, binary: bool):
        self.type = section_type
        self.binary = binary


class Types:
    types = {}
    types["AN"] = Type("AN", False)  # The Article number of a part
    types["UI"] = Type("UI", False)  # unique ID for part identification
    types["TS"] = Type(
        "TS", True
    )  # Unix signed 32 bit UTC timestamp stored as Big Endian)
    types["CH"] = Type("CH", False)  # part charge number
    types["PN"] = Type("PN", False)  # part number
    types["SN"] = Type("SN", False)  # serial number
    types["SC"] = Type("SC", False)  # supplier code
    types["SP"] = Type("SP", False)  # storage place
    types["QT"] = Type("QT", False)  # Quantity of parts in a package
    types["JO"] = Type("JO", False)  # Location ID to assign a 'job' to a device
    types["TY"] = Type("TY", False)  # Device type identifier for production machines
    types["US"] = Type("US", True)  # Part Usage as packed usage
    types["VIN"] = Type("VIN", False)  # Vehicle Identification number

    @classmethod
    def type(cls, section_type: str):
        if section_type not in cls.types:
            raise UnknownCTQRSectionType(f"Unkown {section_type} section type")
        return cls.types[section_type]


class Section:
    """
    holds the data of one section
    """

    def __init__(self, section_type: str, data, version: int, base64: bool = False):
        self.bytes = bytearray()
        self.version = version
        section_type = Types.type(section_type)
        length_header = bytearray()
        zero_byte = bytearray()
        self.type = section_type
        if section_type.binary:
            if base64:
                self.data = b64encode(data)
                data_to_add = data  # we need this temporary data for string data: Add them as bytes to .bytes, but store them as string
                zero_byte = bytearray([0])
            else:
                length = len(data)
                if length == 0:
                    length_header.append(0)
                else:
                    is_lowest_digit = True
                    while length > 0:
                        rest = length % 128
                        length = length // 128
                        if not is_lowest_digit:  # some more bytes to come
                            rest |= 128  # set bit 8
                        is_lowest_digit = False
                        length_header.append(rest)
                length_header.reverse()
                self.data = data
                data_to_add = data  # we need this temporary data for string data: Add them as bytes to .bytes, but store them as string
        else:
            self.data = data
            data_to_add = (
                data.encode()
            )  # we need this temporary data for string data: Add them as bytes to .bytes, but store them as string

            zero_byte = bytearray([0])
        ### create the full data
        self.bytes = (
            self.type.type.encode()
            + str(self.version).encode()
            + ":".encode()
            + length_header
            + data_to_add
            + zero_byte
        )

    def size(self):
        return len(self.bytes)


class CTQR:

    def __init__(self):
        self.sections = []

    def add(self, section) -> int:
        self.sections.append(section)
        length = 0
        for section in self.sections:
            length += section.size()
        return length

    def bytes(self):
        result = "CT".encode()
        for section in self.sections:
            result += section.bytes
        return result

    def add_timestamp(self, base64: bool = False) -> int:
        """
        helper function to add the current time
        """

        return self.add(
            Section(
                "TS",
                bytearray([4]) + int(time.time()).to_bytes(4, "big"),
                # int(time.time()).to_bytes(4, "big"),
                1,
                base64=base64,
            )
        )

    def decode(self, qrcode_raw: bytearray, base64: bool = False) -> bool:
        success = False
        if len(qrcode_raw) < 5:
            raise NoCTQRHeader("No CTQR Header")
        if qrcode_raw[:2].decode() != "CT":
            raise NoCTQRHeader("No CTQR Header")
        # remove id
        qrcode_raw = qrcode_raw[2:]
        pos = 0
        while qrcode_raw and pos < len(qrcode_raw):
            pos = 0
            while qrcode_raw[
                pos : pos + 1
            ].decode() in string.ascii_uppercase and pos < len(qrcode_raw):
                pos += 1
            section_type = qrcode_raw[:pos].decode()
            qrcode_raw = qrcode_raw[pos:]
            pos = 0
            while qrcode_raw[pos : pos + 1].decode() in string.digits and pos < len(
                qrcode_raw
            ):
                pos += 1
            version = int(qrcode_raw[:pos].decode())
            if qrcode_raw[pos : pos + 1].decode() != ":":
                raise DamagedSection("Damaged section header")
            qrcode_raw = qrcode_raw[pos + 1 :]
            pos = 0
            try:
                section_type = Types.type(section_type)
                if not section_type.binary or base64:  # the section is a string
                    while qrcode_raw[pos] != 0 and pos < len(
                        qrcode_raw
                    ):  # searching for terminating 0x0 byte
                        pos += 1
                    data = qrcode_raw[:pos].decode()
                    qrcode_raw = qrcode_raw[pos + 1 :]
                    pos = 0
                else:  # it's binary
                    # try to read the length header
                    length = 0
                    read_header = True
                    while read_header:
                        act_byte = qrcode_raw[pos]
                        read_header = act_byte & 128 != 0
                        act_byte &= 127  # remove bit 8, if anx
                        length = length * 128 + act_byte
                        pos += 1
                    data = qrcode_raw[pos : pos + length]
                    qrcode_raw = qrcode_raw[pos + length :]
                    pos = 0
                section = Section(section_type.type, data, version, base64)
                self.add(section)
            except:
                qrcode_raw = None  # break the loop, because data is corrupt

    def find(self, section_type: str, min_version: int = 0, max_version: int = 0):
        for section in self.sections:
            if min_version > section.version:
                continue
            if max_version != 0 and section.version > max_version:
                continue
            if section.type.type == section_type:
                return section

    def find_all(self, section_type: str, min_version: int = 0, max_version: int = 0):
        result = []
        for section in self.sections:
            if min_version > section.version:
                continue
            if max_version != 0 and section.version > max_version:
                continue
            if section.type.type == section_type:
                result.append(section)
        return result

    def qrcode(self, file_name: str = None):
        """
        creates the QRCode, optionally saves it and returns
        a qrcode.image.pil.PilImage object for further processing

        """
        img = qrcode.make(self.bytes())
        if file_name:
            img.save(file_name)
        return img

    def dmcode(self, file_name: str = None):
        """
        creates the Digital Matrix Code, optionally saves it and returns
        a DataMatrix object for further processing

        """
        dm = DataMatrix(self.bytes())
        if file_name:
            with open(file_name, "w", encoding="utf8") as fout:
                svg = dm.svg()
                fout.write(svg)
        return dm

    def qr_matrix(self) -> list[list[bool]]:
        qr = qrcode.QRCode(
            version=1,
            error_correction=qrcode.constants.ERROR_CORRECT_L,
            box_size=10,
            border=4,
        )
        qr.add_data(self.bytes())
        qr.make(fit=True)
        return qr.get_matrix()

    def dump(self):
        for section in self.sections:
            if section.type.binary:
                if section.type.type == "TS":
                    ts = int.from_bytes(section.data[1:], byteorder="big", signed=True)
                    time_string = datetime.datetime.fromtimestamp(ts).strftime(
                        "%Y-%m-%d %H:%M:%S"
                    )
                    print(f"Time stamp: {time_string}")
                else:
                    print(f"{section.type.type} - binary content")
            else:
                print(f"{section.type.type} - {section.data}")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument(
        "-r",
        "--raw",
        help="escaped string with binary elements",
    )
    parser.add_argument(
        "-s",
        "--sections",
        help="one or more sections, written as type:content",
        nargs="+",
        default=[],
    )
    parser.add_argument(
        "-t", "--timestamp", help="adds a UTC timestamp", action="store_true"
    )
    parser.add_argument(
        "-d",
        "--dump",
        help="dumps a textual summary of the generated QR-Code",
        action="store_true",
    )

    parser.add_argument("-o", "--output", help="write the QR code image as PNG file")

    args = parser.parse_args()
    ctqr = CTQR()
    for section in args.sections:
        elements = section.split(":", 1)
        if len(elements) != 2:
            print(
                f"Section '{section}' is not a valid type:content description - Abort.."
            )
            sys.exit()
        data_type = elements[0]
        content = elements[1]
        try:
            ctqr.add(Section(data_type, content, 1))
        except UnknownCTQRSectionType as ex:
            print(f"Data type '{section}' is not a valid data type - Abort..")
            sys.exit()
    if args.timestamp:
        ctqr.add_timestamp()
    if args.output:
        ctqr.qrcode(args.output)
    if args.dump:
        ctqr.dump()
    # bin_array = b"CT1PN:ABC\x02FU\x09"
    # qr_elements = ctqr.decode(bin_array)
