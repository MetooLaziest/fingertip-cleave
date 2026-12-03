# 第三方组件

发布构建会从上游下载下列原始文件。运行时根据浏览器能力选择 SIMD 或非 SIMD WebAssembly，从游戏所在站点按需加载。源码和模型的 SHA-256 固定在 [构建脚本](https://github.com/MetooLaziest/fingertip-cleave/blob/main/scripts/build.py) 中。

| 组件 | 版本与来源 | 许可 |
| --- | --- | --- |
| MediaPipe Tasks Vision（JS / WASM） | Google MediaPipe Authors，`@mediapipe/tasks-vision@0.10.21`。[npm 包](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.21) | Apache License 2.0。[上游许可证](https://github.com/google-ai-edge/mediapipe/blob/v0.10.21/LICENSE) |
| MediaPipe Hand Landmarker（手掌检测与手部关键点模型） | Google，float16 / 1。[官方模型包](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) | Apache License 2.0。见[官方模型卡第 2 页](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20%28Lite_Full%29%20with%20Fairness%20Oct%202021.pdf#page=2) |

Apache 许可证全文随源码保存在 `scripts/mediapipe-LICENSE.txt`，部署后也可在 `vendor/mediapipe-LICENSE.txt` 阅读。游戏自身的授权见仓库根目录的 LICENSE。
