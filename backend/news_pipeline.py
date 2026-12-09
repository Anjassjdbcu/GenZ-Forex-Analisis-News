#!/usr/bin/env python3
"""
GenZ Forex — Pipeline Berita & Keluarga Nemotron Real-Time
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nemotron_engine import run

if __name__ == "__main__":
    run()
