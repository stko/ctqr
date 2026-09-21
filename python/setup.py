from setuptools import setup, find_packages

setup(
    name="ctqr",
    version="0.0.1",
    description="Read and generate Container QR Codes",
    license="MIT",
    packages=["ctqr"],
    install_requires=["qrcode[pil]"],
    author="Steffen Köhler",
    author_email="steffen@koehler.de",
    keywords=["ctqr"],
    url="https://github.com/stko/ctqr",
)
