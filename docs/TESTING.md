# Verifying a Printset build

The build check verifies both entry points, script syntax, content hashes, permissions, local assets and the self-contained offline edition. The Node tests independently exercise image metadata, resolution, counts, duplicate handling, ZIP boundaries, archive bytes and offline routing.

Use these steps for final browser acceptance.

1. Verify that the first visit shows Choose images, Try a sample and collapsed settings. Open the sample. Expect 12 of 15 valid positions and blocked download. Choose Fix all sample issues. Expect 15 of 15 and five sizes. Change to 300 PPI to confirm the sample blocks again.
2. Choose 15 independently prepared files including a landscape group, a non-Latin name and JPEGs. Inspect the exported checklist. Check individual inner archives, original bytes and print guide filenames.
3. Keep 15 files but substitute an exact copy with a different name. Check for a duplicate. Remove a size, use Add files and then Replace all. The second selection starts a fresh set.
4. Test unreadable files, mismatched dimensions, insufficient pixels, unassigned ratios and a missing whole artwork. Use a keyboard to edit the names, remove one entry and replace a single image. Return from the sample and verify the previous settings and originals.
5. Select a square and a 5:7 set. Check that changing the last two columns cannot silently move an image to a different ratio.
6. Check 50 and 51 images, the 150 MB total, and a final stored ZIP of exactly 20,000,000 bytes. An extra byte should block export even before a download is attempted.
7. Switch languages and inspect keyboard navigation and small viewports. Check the privacy page. Disable the network after the worker is active. Reload and export both a sample and a custom set. Open the privacy page and the index.html alias offline.
8. Extract the actual release archive. Open Printset.html directly, import the 15 practice images and repeat the core workflow. No browser extension, account, installer or server is needed.
9. Fix the sample one issue at a time. Compare both duplicate previews. Expect 13, 14 and 15 passes. Only the last step enables download. Escape must return keyboard focus to the originating cell. Try the same repairs with an imported set in the background and restore that set.
10. Click a missing slot in an imported set. Cancel, try the wrong aspect ratio, then choose the correct one. Verify that only the intended slot is filled. Open a cell with multiple files, select an individual filename and confirm its editor receives focus.
11. Compare the extension/ folder of the manual ZIP to the store ZIP. Check the store manifest at its root. Loading the extracted workbench as a file tests the page only. In a separate, authorized Chrome installation, load the unpacked extension and verify that the toolbar opens a local extension tab offline. The Node test uses a simulated Chrome API, not an installed extension.
12. Import five differently named images covering all ratios. Try Group as one, undo it, and verify the original groups. With a complete 5:7 or square set, switch ratios from the suggested action and verify the result. Cancel Clear files, then confirm it. An entirely unreadable replacement batch should leave the existing set in place.
13. At 320, 390, 768 and 1280 pixels, check both languages. Open the guide, settings, file editor, comparison and duplicate dialog. The last file must remain reachable. Check keyboard focus after Escape, file replacement and saving.
14. Import 50 files representing 10 complete artworks. Check the five ZIPs and all 50 original files. Repeat with 50 unrelated filenames. Resolve the grouping prompt, open the last editor row on a phone-sized viewport, and ensure that a full set directs missing slots to file management.

An emulated viewport is not physical mobile hardware. A successful ZIP check does not demonstrate marketplace acceptance.
