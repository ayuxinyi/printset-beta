# Printset

Check a printable wall art set in your browser. Printset compares every artwork with the expected print ratios, catches exact duplicates and checks the final ZIP sizes before you download. Original JPGs and PNGs stay on your device.

## What this tool is for

Printset is a pre-listing check for digital wall art sellers. If one product contains three artworks and five promised print ratios, you need 15 correctly prepared files. Printset finds a missing ratio, a byte-identical duplicate or a file that is too small, then creates one delivery ZIP per ratio after the set passes.

It does not crop or upscale images, upload to Etsy, or replace a design editor. Finish your artwork exports first, then use Printset as the final delivery check.

**[Open Printset](https://ayuxinyi.github.io/printset-beta/?lang=en)** · [中文界面](https://ayuxinyi.github.io/printset-beta/?lang=zh) · [Download the offline edition](https://github.com/ayuxinyi/printset-beta/releases/latest/download/Printset-Offline.zip)

**[Download the Chrome extension package](https://github.com/ayuxinyi/printset-beta/raw/main/docs/Printset-Chrome-Extension.zip)** · [Chrome extension installation guide](docs/CHROME-EXTENSION.md)

## Try it in one minute

1. The opening sample intentionally has three problems. Dune is missing a size, one Tide export is too small, and one Mesa image is a renamed copy.
2. Choose **Load corrected sample**. All 15 positions should pass. The five sizes below the table include the guides and ZIP overhead.
3. Choose **Download sample** and extract the outer ZIP once. Each inner ZIP has three originals and a printing guide.

## Check your own listing

Prepare five cropped files per artwork. Use a common prefix. For example, one complete row might be `Dune_2x3.jpg`, `Dune_3x4.jpg`, `Dune_4x5.jpg`, `Dune_11x14.jpg`, and `Dune_A3.jpg`.

Choose the count you actually intend to sell. Auto detection cannot detect an entirely missing artwork. Select the resolution and print sizes you promise your buyer. The first three ratios are 2:3, 3:4 and 4:5. Pick any pair of 11:14, ISO A, 5:7 and square for the last two.

Click a file in the table to edit its group or replace just that image. Drop additional images to fill gaps. Save the checklist for your own records. When the set passes, extract the downloaded bundle once and check each inner ZIP before uploading it to your marketplace.

| Limit | How it works |
| --- | --- |
| Up to 10 artworks | 50 files and 150,000,000 bytes per import including existing files |
| 20,000,000 bytes per inner ZIP | Includes instructions and archive overhead. Original images are stored without recompression |
| 150, 200, 240 or 300 PPI | Short and long sides are checked against rounded pixel targets, independent of orientation |
| 0.6% ratio tolerance | The filename hint and actual dimensions must agree. A manual assignment cannot override geometry |

Printset catches byte-identical duplicates. Review crops, sharpness, rights and any personal metadata separately. It does not crop, upscale, connect to a shop, take payments or perform marketplace uploads. This is an independent project.

## Offline use and privacy

A supported browser can cache the site after the initial load. Alternatively extract the offline edition and double-click `Printset.html`. It includes a bilingual guide and 15 examples for practice. No account or network connection is required to use the extracted app. Work is cleared on reload. [Privacy notice](https://ayuxinyi.github.io/printset-beta/privacy.html)

## 中文快速上手

打开网页，点“换成完整示例”。看到 15 个位置全部通过后可下载示例包。处理自己的图片时，按商品承诺选择作品数、打印精度、尺寸和比例。点表格中的文件可以改分组、单张替换或移除。缺图时可直接拖入补充。下载交付包后只解压外层一次，上传前请检查各个内包。详见[中英文操作指南](docs/START.txt)。

## Build and verify

The project uses Python 3.10+ and Node.js 22+ for local checks. No package install or external runtime resource is needed.

```sh
python3 scripts/build.py
python3 scripts/check_build.py
node --test tests/*.test.cjs
python3 scripts/package_release.py
python3 -m http.server 4173 --bind 127.0.0.1 --directory app
```

Edit the files in `src/` and regenerate the root and `app/` pages. Both paths remain usable. The downloadable ZIP is created in `dist/`. Open the local page at [127.0.0.1](http://127.0.0.1:4173/). See the [release checks](docs/TESTING.md).

The bundled JSZip 3.10.1 and pako notices are included with the code. The original beta commit [de8cffd](https://github.com/ayuxinyi/printset-beta/tree/de8cffd) carried a [license notice](https://github.com/ayuxinyi/printset-beta/blob/de8cffd/LICENSE). Later additions do not include a new open-source license grant.
