# Runtime dictionary bundle

This directory is the canonical runtime data source. The extension does not package it.
`bundle.json` pins the bytes and SHA-256 of all assets and derives a bundle version from
the ordered file manifest. Node startup and `npm run build` verify the complete bundle.

The initial bundle preserves the bytes previously shipped with browser extension 0.1.7:
15,434 approved Remember Me entries, 82,810 WordNet headwords and 146,548 IPA spellings.
Original notices, licenses and IPA corresponding source archives remain with the data.
Generation databases and review evidence are not deployed.

To publish a new bundle, prepare a new directory containing `rememberme/` from the
verified `dict:package` pipeline and pinned `wordnet/` and `ipa/` assets. With the
backend library built, run `node scripts/seal-dictionary-bundle.mjs NEW_DIRECTORY`.
It refuses an existing bundle manifest and validates the resulting bundle. Review the
data change and replace this directory as a complete release; never edit deployed shards
in place. Retain the preceding API-compatible release for rollback.

The Node build copies this data to `.build/dictionary`; deployment archives place it
under `runtime/public/dictionary`. `README.md` is explanatory and outside the sealed
three data directories. The master generation pipeline and account database remain separate.
