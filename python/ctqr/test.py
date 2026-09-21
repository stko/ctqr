import datetime
import time
from ctqr import CTQR, Section

base64 = False

section = Section("AN", "000,564,1230-A", 1)

section = Section("US", bytearray(range(149)), 1, base64=base64)
print(section.bytes.hex())

for i in range(len(section.bytes)):
    if section.bytes[i] > 31 and section.bytes[i] < 128:
        print(section.bytes[i : i + 1].decode("ascii"), end="")
    else:
        print(".", end="")
print()
ctqr = CTQR()
# print(ctqr.add(section))
print(ctqr.add(Section("VIN", "672001235", 1)))
print(ctqr.add(Section("AN", "000,564,1230-A", 1)))
print(ctqr.add(Section("UI", "3d743b952eb9", 1)))
print(ctqr.add_timestamp())

b = ctqr.bytes()

print(b.hex())
for i in range(len(b)):
    if b[i] > 31 and b[i] < 128:
        print(b[i : i + 1].decode("ascii"), end="")
    else:
        print(".", end="")
print()
ctqr_out = CTQR()
ctqr_out.decode(b, base64=base64)
section_an = ctqr_out.find("AN")
if section_an:
    print("section AN", section_an.data)
section_ts = ctqr_out.find("TS")
if section_ts:
    ts = int.from_bytes(section_ts.data, byteorder="big", signed=True)
    print(datetime.datetime.fromtimestamp(ts).strftime("%Y-%m-%d %H:%M:%S"))
sections_us = ctqr_out.find_all("US")
for s in sections_us:
    print(s.data.hex())
ctqr.qrcode("image.png")
ctqr.dmcode("dmcode.svg")
matrix = ctqr.qr_matrix()
pass
