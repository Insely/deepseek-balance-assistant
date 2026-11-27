# 品牌素材说明

使用内置 imagegen，基于用户提供的鲸鱼女仆插画生成两张配套素材（2026-11-27）。没有使用 API/CLI 模式。

设计：海军蓝 #173561、海蓝 #315cba、青绿 #48c8cb、冰白 #edf8fb、金币金 #f3c45d。沿用原生系统字体。封面右侧保留完整角色，左侧用真实文字排版；图标突出头像，安装按钮位于插画下方。小尺寸侧边栏使用简化头像。图片不含固定余额数字，避免与实际余额混淆。

- assets/brand/cover.png：生成封面原稿。
- assets/brand/icon.png：生成图标原稿，保留透明角。
- installer/ui/assets/cover.jpg：用于安装器的压缩封面。
- installer/assets/icon.png、icon.ico、icon.icns：各平台图标。
- icon.svg、src/brand.ts：内嵌缩略图，不访问网络。

## 重新生成派生文件

`node scripts/build-brand.mjs` 从已保存的 PNG 缩略图生成插件 SVG、侧边栏数据 URI 和 Windows ICO，可在各开发平台执行。安装器打包直接使用仓库中的图标，无需生成服务。

重新绘制原稿后，可用 macOS `sips` 调整尺寸，并从标准 `.iconset` 用 `iconutil -c icns` 生成 ICNS。转换仅用于缩放和文件格式，透明通道保留。Windows ICO 的 16、32、64、128、256 尺寸源文件位于 `installer/assets/`，Mac 主图为 1024 像素。

原始参考图由项目维护者提供。发布者应确认参考图和相关品牌的使用权；本社区项目不代表 DeepSeek 官方。

## 封面提示词

Use case: illustration-story / brand asset.
Asset type: wide illustrated cover for the community app “DeepSeek 余额助手”, also used as installer header artwork.
Input image 1 is the user's visual reference for character identity, anime drawing style, blue-teal palette and charming mood. Create a polished new composition inspired closely by it.
Subject: same cheerful chibi blue-haired whale maid, blue eyes, white frilled headband, navy and white modest maid dress, cute whale tail; holding a large bowl of rice with two chopsticks. One or two gold yuan coins, small delicate sparkles.
Composition: very wide landscape 2:1 canvas. Character and rice bowl occupy RIGHT half, entirely visible with head, tail, feet, and bowl comfortably inside the canvas; LEFT 45% calm deep navy-to-ocean-blue background with ample empty space for real HTML typography. No illustrated text on the left. Keep a balanced thin luminous cyan rounded glass frame near edges, understated aquatic glow, minimal background details. No busy circuit networks.
Style: high-quality clean anime illustration, crisp smooth outlines, warm friendly expression, polished colored shading faithful to reference.
Palette: deep navy #173561, marine blue #315cba, turquoise #48c8cb, pale ice #edf8fb, warm coin gold #f3c45d.
Constraints: NO text, NO numerals, NO balance speech bubble, NO logos, NO watermark. This is standalone artwork, not an image of a screen or UI mockup.

## 图标提示词

Use case: illustration-story / brand asset.
Asset type: square desktop app icon for “DeepSeek 余额助手”.
Input image 1: user reference for the character and style. Create a coordinated, simpler close-up icon inspired closely by this cheerful chibi whale maid.
Square 1024 x 1024 canvas. A single blue-haired whale maid's very cute happy face and shoulders occupy 75% of the icon, centered, large bright blue eyes, white frilled maid headband, navy and white modest costume. A small rice bowl at the bottom with two chopsticks and ONE large gold yuan coin beside her. A small whale tail silhouette may peek behind the shoulders. Crisp smooth anime outline, clean colored shading, simple forms readable when shrunk. Background is rich marine blue with gentle teal glow; rounded-square glass tile with a restrained thin pale cyan edge, comfortable outer padding, transparent corners outside the rounded tile. Strong contrast around face. No extra scene or floating details, no balance bubble, no text, no numerals, no logos, no watermark. Match the reference navy #173561, marine blue #315cba, turquoise #48c8cb, pale ice #edf8fb, gold #f3c45d. This is final standalone icon artwork, not a screen mockup.

## README 封面透明背景修订

使用内置 imagegen 编辑 `assets/brand/readme-cover-transparent.png`，去掉截图浅色外边距，外侧采用透明背景（2026-11-27）。中英文 README 共用该文件。

提示词：

Edit the attached exact README banner. Remove ONLY the pale off-white screenshot margin outside the blue rounded rectangle. Trim the canvas tightly to the outer bounds of the blue banner and make any area outside its rounded corners fully transparent. Preserve ALL banner contents exactly: same character, rice bowl, coins, blue/cyan luminous frame, composition and every existing typographic detail. Exact visible text stays: 'DEEPSEEK HARNESS', 'DeepSeek', '余额助手', '每个模型，余额随行。', and 'v0.5.0'. Do not redraw, rephrase, recolor or add anything inside the blue banner. No white padding or off-white outline outside the banner. Deliver a transparent PNG of the tightly bounded original banner.
