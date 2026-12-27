# 搬家计算器

填好家具、电梯、楼梯、门和走廊拐角的尺寸，自动计算大件家具能不能进、每一关每边还剩多少，并用可拖动的三维动画演示怎么搬。

*A single-file, offline web calculator that checks whether large furniture fits through elevators, stairs, doors and corners, and animates how to move it. UI in Chinese.*

## 使用

用浏览器打开 `index.html` 就行，不用安装，不用联网。计算全部在本机完成，不上传任何数据。

默认单位是毫米，可以换成厘米。填的数像是用错了单位时（比如按毫米算，沙发总长却填了 220），页面会先提醒，点一下就能改过来。

iPhone 不能直接运行别人发来的网页文件，需要把它放到网上，用链接打开。用 GitHub Pages 发布本仓库的根目录即可。

## 没有算进去的

- 弧形楼梯、扇形踏步，以及从楼梯扶手上方翻过去的搬法
- 床垫能弯、海绵能压，这里都当硬的算
- 重量、需要几个人抬、电梯限重
- 两扇门挨得很近时，家具同时卡在两扇门里的情况：每一关是单独算的

“没找到走法”不等于一定进不去。结果按填写的尺寸计算，动手前请现场复量。

## 开发

源文件在 `src/`，没有第三方依赖。改完后运行：

```
node build.js
```

它会重新生成 `index.html`。

- `core.js`：几何和路线计算
- `sizes.js`：要填的尺寸、常见家具的例子、单位填错的判断
- `worker.js`：后台计算线程
- `view.js`：三维画面
- `app.js`：界面和搬法描述
- `page.html`：页面结构和样式

### 测试

需要 Node.js 22 或更新的版本，不用安装别的东西，大约一分钟：

```
node --test test/*.test.js
```

- `limits.test.js`：和手算得出的极限比
- `presets.test.js`、`random.test.js`、`random-door.test.js`：把说“能过”的路线逐点重放，用另写的一套墙检查有没有穿过去
- `units.test.js`：单位填错要提醒，真实尺寸不误报
- `page.test.js`：不用浏览器跑一遍界面，换单位以后不留旧单位的文字
- `stage.test.js`：自己挪的时候家具不出现场，开关的圆钮不出底座
- `build.test.js`：`index.html` 和 `src/` 一致

合并请求和推送到 `main` 时，GitHub 会自动跑一遍。

## 许可

[MIT](LICENSE)
