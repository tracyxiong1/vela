# Vela 工作台素材说明

Vela 使用项目已有的帆船标志。界面参考 [Manus 中文工作台](https://manus.im/app)，没有内嵌登录页、用户截图、会话、第三方跟踪代码或远程字体请求。所有运行时图像和字体都在 `apps/web/public/` 下由当前 Vela 服务提供。

## 本地素材和依赖

- `sail.svg` 沿用 Vela 标志。节日横幅 `holiday.webp`、横幅 `explore.webp` 和 `websites.webp`、移动应用卡片 `coffee.webp`、`habit.webp`、`waves.webp` 和 `closet.webp` 为这次界面制作的静态插图。
- 标题使用 [Noto Serif SC](apps/web/public/fonts/NotoSerifSC-license.txt) 中文子集，字标使用 [Libre Baskerville](apps/web/public/fonts/LibreBaskerville-license.txt)。字体授权文本随文件提供。
- 交互图标来自 [Lucide](https://lucide.dev/) 和 [Tabler Icons](https://tabler.io/icons)，另有项目内绘制的线条图标。`icons/` 下的工具栏矢量图取自 Manus 公开页面的内联 SVG。

## 图库缩略图

`apps/web/public/showcase/` 中带序号的缩略图参考 Manus 公开页面，已缩放并转换为本地 WebP。来源包括[幻灯片](https://manus.im/zh-cn/features/ai-slides)、[视频](https://manus.im/zh-cn/features/video)、[图像](https://manus.im/zh-cn/tools/ai-image-generator)、[网站](https://manus.im/zh-cn/features/webapp)和[设计](https://manus.im/zh-cn/tools/ai-design)。视频模板仅使用静态预览。图库不会拉取远程视频、音频或登录后的个人文件。

以下清单记录原始链接，便于检查与替换。未核实公开素材的再分发授权，公开发布前请核实或替换这些缩略图和图标。


- [slide-0.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/bXckY7Ou622E1I615OFGop/729428d0-ba58-458a-bb1f-fe4bee3624b8/2d1f21ff-7107-4fb8-92ee-ef8d6cfad26a_0.png)
- [slide-1.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/DUxR1KtdWG6dOiWizlebSN/9a9fe09a-738a-4d99-b61a-2fa695e68ac1/e1d9e22d-9fad-4063-b606-8181bc799217_0.png)
- [slide-2.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/3Vb1DPcNcX9NIuyersCaqu/b7dfb273-15df-4eb4-8f74-adff562f3b8d/b5e900fc-e816-43b4-8b9f-c96dcbc16c8b_0.png)
- [slide-3.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/W2zRQOkkEfzQ4x0y0GOSaJ/ef1d8517-a20a-418a-bb00-84ee8d5fd9fd/9c7095f9-f2a8-419c-88cd-20cef7bfee9e_0.png)
- [slide-4.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/7RxbKi8eDemJ0vwZroVzzY/32dedf6e-1cdf-46c2-84b1-1bcbb1455ad9/1c312627-6de6-4627-9a8e-e2e9b7d16ded_0.png)
- [slide-5.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/addon_slides/395d67021cb07090201f3c473ec34c5c.png)
- [slide-6.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/LtnwLkckocmWjFQKa7FjaN/770ceeef-a2da-4f1d-8ac9-1f5833def54f/1241c24f-5486-4eb8-9a4e-e08e70cc59df_0.png)
- [slide-7.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/5awvllyrgKArYcxN64BXgU/4d54889f-6263-468b-a9d9-f07bd70965a1/071e1ac3-d817-4bd2-82a1-27598673b933_0.png)
- [slide-8.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/slides_screenshots/125906/BGEnzmGyuaRee0F5BeNsT6/723d1b14-cb3d-438b-a1e6-975704201d48/6a9e91fc-85a0-49b2-b6d3-8d070c011626_0.png)
- [slide-9.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/previews/addon_slides/f2cdfe8b1d3220382dde4511bbe0928f.png)
- [slide-10.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/detail_assets/8ce8257067706f1706bcceddc0749674.png)
- [slide-11.webp](https://d1oupeiobkpcny.cloudfront.net/slide_templates/detail_assets/c6a81f171ec2c1471119ef472bc51363.png)
- [video-12.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/12/08/850c07188a831f9e298cb80b94405a18b149c7a0a0645039952f8102f4c59191.jpg)
- [video-13.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/12/08/630d958833b01ab035bbb4ffe0f14d0e7c4cd864767f0ff0853c3c3d2f8f1aed.jpg)
- [video-14.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/12/08/83bde5e662d57b532ba26977096bbbf5d482f1adeea21befe8a2b5a187f4b756.jpg)
- [video-15.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/12/08/58d7f7af208fb6a42e0cfba8271271c55d1c56750a10eabb22e783ff47900c2c.jpg)
- [art-16.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/4fca125feb994dedb6f88e15a29adffc62b12152ef75838908151aac370d14b3.webp)
- [art-17.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/f2e67da5a74358735705c0316743566621741bca281612918590834ddcebbcf1.webp)
- [art-18.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/7daa198e8f3c20ea825000f478c588145026a73a1e97b17a24516618e5151c10.webp)
- [art-19.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/b4dad1ac77ae0278134ce5e138df88e45a8e26942423291782ed1746cecebaef.webp)
- [art-20.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/ffedccbd13f87a46870cb06ac89cff19ba80782516f8b5cc2dd2e681cd873c95.webp)
- [art-22.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/dd93e09ce9fc065338481ffa1f591e7e17f21d3b94b2d0382a1bd3101b2b30d2.webp)
- [art-23.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/17d41f7ab4c4d4381433bc5e2db2b3d0f2edf2f15700fb540231a48df84cda8b.webp)
- [art-24.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/456336a673b1d85d1e2217fe93db99e34cf2c39a06c9d282e3083f5d091b91de.webp)
- [art-27.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/d3d6d248297154261152dab37f9ba4cfaa9b418a3423ef0b6687cb0d7cc7f992.webp)
- [art-28.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/45da3c94f3ccef0d4a17accc9512015457e6bc3bcb57faf0f54f13e3ec403001.webp)
- [art-29.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/f16c3cdc0e2e3e9a245104a7dcb92a04dfd3bf054c78f09671dca307519543b0.webp)
- [art-30.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/8166d18d217c761f3e641cbd82bbf36f094385d6da1e02a984a4ce716bb00273.webp)
- [art-32.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/490596d3a7ee96f8d262a18e4e49bef571c75678a25ad8e7b4c664a1987cdff4.webp)
- [art-36.webp](https://files.manuscdn.com/assets/dashboard/materials/2026/11/16/38bc64a09d329e79de98577b48f7c3f1255f9358576c2659e4829b42b66d78ee.webp)
- [site-38.webp](https://assets.manuscdn.com/webapp/_next/static/media/websiteFeatureFullStack.2w5nl6iu9jth_.webp)
- [site-40.webp](https://assets.manuscdn.com/webapp/_next/static/media/websiteFeatureRank.0r7f9ivisln3e.webp)
- [site-44.webp](https://assets.manuscdn.com/webapp/_next/static/media/websiteExampleTools.3v5vr4tan0gjh.webp)
- [site-45.webp](https://assets.manuscdn.com/webapp/_next/static/media/websiteExampleQueue.2pe3oa3awctyu.webp)
- [site-46.webp](https://assets.manuscdn.com/webapp/_next/static/media/websiteExampleStore.16swn0lp1tr82.webp)
- [design-48.webp](https://files.manuscdn.com/assets/dashboard/materials/2025/12/18/84dd0d8a94469a81462b21406c79bc76f38a17265426441bba01a839a4624c7a.webp)
- [design-49.webp](https://files.manuscdn.com/assets/dashboard/materials/2025/12/18/80ae7bff5495cd72346db50a4914b8eda6b52581e8aae1f80405be4135367800.webp)
- [design-51.webp](https://files.manuscdn.com/assets/dashboard/materials/2025/12/19/89bb71d22831eb7e1b09d508af2ac6b6057bd14c92cb31106b38876a70350343.webp)
- [design-52.webp](https://files.manuscdn.com/assets/dashboard/materials/2025/12/19/68f3790eabcf5e5590941c4945beb3e62e60eef50d47c2433164c77882e0279a.webp)
- [design-53.webp](https://files.manuscdn.com/assets/dashboard/materials/2025/12/19/91bac16bf604878882f114f66ae90b1631afc108bab144218bddadf8af46ee88.webp)
