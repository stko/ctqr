from setuptools import setup, find_packages

setup(
    name="ctqr",
    version="0.0.1",
    description="Read and generate Container QR Codes",
    license="MIT",
    packages=["ctqr"],
    install_requires=["qrcode[pil]"],
    author="Steffen Köhler",
    author_email="steffen.koehler@mt-technology.de",
    keywords=["ctqr"],
    url="https://git.s26314.creoline.cloud/toplevel/inhouse/ctqr",
)
