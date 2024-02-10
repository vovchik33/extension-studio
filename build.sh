#!/usr/bin/env bash
version='0_2'
builddir='builds'
name=filter-branches_${version}

mkdir ${builddir}
cd src
zip -r ../${builddir}/${name} *