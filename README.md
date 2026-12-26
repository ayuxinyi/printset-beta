# Printset

Check a printable wall art set in your browser. Printset compares every artwork with the expected print ratios, catches exact duplicates and checks the final ZIP sizes before you download. Original JPGs and PNGs stay on your device.

**[Open Printset](https://ayuxinyi.github.io/printset-beta/?lang=en)** · [中文界面](https://ayuxinyi.github.io/printset-beta/?lang=zh) · [Download the offline edition](https://github.com/ayuxinyi/printset-beta/releases/latest/download/Printset-Offline.zip)

**[Download the Chrome extension package](https://github.com/ayuxinyi/printset-beta/raw/main/docs/Printset-Chrome-Extension.zip)** · [Chrome extension installation guide](docs/CHROME-EXTENSION.md)

Version 1.2 opens with a blank drop area. Check your files or try the optional practice set. The Chrome extension includes the full workspace. Load the unpacked extension in Developer mode, then click its toolbar icon. It works offline and requests no site permissions. The download is a manual installation package.

![Printset image picker with three sample prints](docs/start.png)

## Try it in one minute

1. Select **Try a sample**. The practice set has three problems. Dune is missing a size, one Tide export is too small, and one Mesa image is a renamed copy.
2. Use each issue’s action to add a file, replace it or compare duplicates. Or choose **Fix all sample issues**. All 15 positions should pass. Each ZIP size includes its guide and archive overhead.
3. Choose **Download sample** and extract the outer ZIP once. Each inner ZIP has three originals and a printing guide.

![Three sample issues and their actions](docs/workspace.png)

## Check your own listing

Prepare five cropped files per artwork. Use a common prefix. For example, one complete row might be `Dune_2x3.jpg`, `Dune_3x4.jpg`, `Dune_4x5.jpg`, `Dune_11x14.jpg`, and `Dune_A3.jpg`.

Choose the count you actually intend to sell. Auto detection cannot detect an entirely missing artwork. Select the resolution and print sizes you promise your buyer. The first three ratios are 2:3, 3:4 and 4:5. Pick any pair of 11:14, ISO A, 5:7 and square for the last two.

Use **Add image** to fill one missing size or drop several images anywhere on the page. Choose **Manage files** to correct grouping. Open **All print ratios** to inspect individual files. When a complete set of sizes has inconsistent names, you can group the files together and undo that change. Save the checklist for your own records. When the set passes, extract the downloaded bundle once and check each inner ZIP before uploading it to your marketplace.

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

适合出售可打印数字画的创作者。三幅画各有五种打印比例，需要准备 15 张图。点“试用示例”逐项处理，或点“修复全部示例”试下载。处理自己的图片时，按商品承诺选择作品数、打印精度、尺寸和比例。漏图可以直接补到对应作品，也可以批量追加、单张替换或并排比对重复文件。点“管理文件”调整分组。下载后只解压外层一次，上传前请检查各个内包。详见[中英文操作指南](docs/START.txt)。

Chrome 1.2 版已内置整个工作台，点击工具栏图标即可在本地打开，不用联网。使用[开发者模式安装说明](docs/CHROME-EXTENSION.md)手动加载。1.0 版本的网页入口仍可继续使用。

## Build and verify

The project uses Python 3.10+ and Node.js 22+ for local checks. No package install or external runtime resource is needed.

```sh
python3 scripts/build.py
python3 scripts/check_build.py
node --test tests/*.test.cjs
python3 scripts/package_release.py
python3 -m http.server 4173 --bind 127.0.0.1 --directory app
```

Edit the files in `src/` and regenerate the root, `app/`, and `extension/workbench.*` assets. The extension manifest, action and locales are maintained in `extension/`. Packaging writes the offline ZIP, manual Chrome ZIP and store upload ZIP to `dist/`. Only the manual ZIP is mirrored to `docs/`. The store ZIP has a root manifest and contains only allowlisted runtime files. Open the local page at [127.0.0.1](http://127.0.0.1:4173/). See the [release checks](docs/TESTING.md).

The bundled JSZip 3.10.1 and pako notices are included with the code. In the extension build the JSZip timer shim accepts only function callbacks. The original beta commit [de8cffd](https://github.com/ayuxinyi/printset-beta/tree/de8cffd) carried a [license notice](https://github.com/ayuxinyi/printset-beta/blob/de8cffd/LICENSE). Later additions do not include a new open-source license grant.
