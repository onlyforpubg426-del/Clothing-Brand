# Bundle a portable copy of the complete storefront, including the WebGL collection.
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
function New-VantaDataUri($Path, $MimeType) {
    $bytes=[System.IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $Path).Path)
    "data:$MimeType;base64,"+[Convert]::ToBase64String($bytes)
}
$files=@{}
foreach ($name in 'looks-a','looks-b','items-a','items-b','rail/cloth0','rail/cloth1','rail/cloth2') {
    $file="assets/$name.png"
    $files[$file]=New-VantaDataUri $file 'image/png'
}
$files['assets/rail/scene.js']=New-VantaDataUri 'assets/rail/scene.js' 'text/javascript'
$document=Get-Content -Raw -Encoding UTF8 index.html
$document=$document -replace '(?m)^\s*<link rel="(stylesheet|preload)".*$', '' -replace '<script src="app\.js[^"]*" defer></script>', ''
$document=$document.Replace("assets/mark.svg",(New-VantaDataUri 'assets/mark.svg' 'image/svg+xml'))
$styles=(Get-Content -Raw -Encoding UTF8 style.css)+(Get-Content -Raw -Encoding UTF8 rail.css)
$styles=$styles.Replace('url(assets/looks-a.png)','var(--lineup)')
$document=$document.Replace('</head>',"<style>$styles</style></head>")
$source=Get-Content -Raw -Encoding UTF8 app.js
$license=Get-Content -Raw -Encoding UTF8 assets/rail/THREE-LICENSE.txt
$init=@"
for(const [path,url] of Object.entries(window.vantaFiles)){
  const comma=url.indexOf(',')
  const data=atob(url.slice(comma+1))
  const bytes=new Uint8Array(data.length)
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
  window.vantaFiles[path]=URL.createObjectURL(new Blob([bytes],{type:url.slice(5,url.indexOf(';'))}))
}
document.documentElement.style.setProperty('--lineup','url('+window.vantaFiles['assets/looks-a.png']+')')
"@
$document=$document.Replace('</body>',"<script>/* $license */ window.vantaFiles="+($files|ConvertTo-Json -Compress)+";$init
$source</script></body>")
Set-Content -LiteralPath 'VANTA.html' -Value $document -Encoding UTF8
