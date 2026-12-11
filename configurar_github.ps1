# Assistente de configuração dos avisos no celular (App Integra)
# Como rodar (no Terminal do app ou no PowerShell):
#   powershell -ExecutionPolicy Bypass -File "C:\Users\PauloCesarTorresdeFr\Desktop\CLAUDE\avisos_push\configurar_github.ps1"
$ErrorActionPreference = "Continue"   # o git escreve mensagens normais no canal de erro
$pasta = "C:\Users\PauloCesarTorresdeFr\Desktop\CLAUDE\avisos_push"
$hosting = "C:\Users\PauloCesarTorresdeFr\Desktop\CLAUDE\Painel TV\firebase_hosting"
Set-Location $pasta

function Titulo($t) { Write-Host ""; Write-Host ("=" * 70) -ForegroundColor Cyan; Write-Host "  $t" -ForegroundColor Cyan; Write-Host ("=" * 70) -ForegroundColor Cyan }
function Pausa($t) { Write-Host ""; Read-Host "  >> $t  (aperte ENTER)" | Out-Null }

Titulo "ETAPA 1 de 4 - Endereço do seu repositório no GitHub"
Write-Host "  No navegador, abra a página do repositório avisos-integra que você criou."
Write-Host "  Copie o endereço que está na BARRA DE ENDEREÇO do navegador (lá em cima)."
Write-Host "  Exemplo:  https://github.com/fulano/avisos-integra" -ForegroundColor DarkGray
$url = ""
while ($true) {
  $url = (Read-Host "  Cole aqui o endereço (botão direito do mouse cola) e aperte ENTER").Trim()
  if ($url -match '^(https://)?(www\.)?github\.com/([^/\s?#]+)/([^/\s?#]+)') { $url = "https://github.com/" + $Matches[3] + "/" + ($Matches[4] -replace '\.git$',''); break }
  Write-Host "  Esse endereço não parece certo. Ele deve começar com https://github.com/ e terminar com o nome do repositório." -ForegroundColor Yellow
}
$usuario = ($url -split '/')[3]
Write-Host "  OK! Usuário do GitHub: $usuario" -ForegroundColor Green

Titulo "ETAPA 2 de 4 - Enviar os arquivos do robô para o GitHub"
$tem = (cmd /c "git remote 2>nul") -split "`n"
if ($tem -contains "origin") { cmd /c "git remote set-url origin $url.git" } else { cmd /c "git remote add origin $url.git" }
function JaEnviado { $l = (cmd /c "git rev-parse HEAD").Trim(); $r = (cmd /c "git ls-remote origin refs/heads/main 2>nul") -split "\s" | Select-Object -First 1; return ($r -and $l -eq $r) }
if (JaEnviado) { Write-Host "  Os arquivos já estão no GitHub (envio anterior deu certo). Seguindo..." -ForegroundColor Green }
else {
  Write-Host "  Enviando... Se abrir uma janela do GitHub pedindo login:"
  Write-Host "  clique em 'Sign in with your browser' e depois em 'Authorize' no navegador." -ForegroundColor Yellow
  cmd /c "git push -u origin main 2>&1" | Out-Host
  if (-not (JaEnviado)) {
    Write-Host "  O repositório já tinha arquivos (ex.: README). Juntando e enviando de novo..." -ForegroundColor Yellow
    cmd /c "git pull origin main --allow-unrelated-histories --no-edit 2>&1" | Out-Host
    cmd /c "git push -u origin main 2>&1" | Out-Host
  }
  if (-not (JaEnviado)) { Write-Host "  Não foi possível enviar. Avise o Claude (ele lê este Terminal)." -ForegroundColor Red; Pausa "Para fechar"; exit 1 }
}
Write-Host "  Arquivos enviados com sucesso!" -ForegroundColor Green

Titulo "ETAPA 3 de 4 - Guardar a chave secreta no GitHub (FIREBASE_SA)"
$chave = Get-ChildItem "$env:USERPROFILE\Downloads" -Filter "*firebase-adminsdk*.json" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $chave) {
  Write-Host "  Não achei a chave na pasta Downloads." -ForegroundColor Yellow
  Write-Host "  Gere em: Console Firebase > Configurações do projeto > Contas de serviço > Gerar nova chave privada"
  Pausa "Depois de baixar a chave"
  $chave = Get-ChildItem "$env:USERPROFILE\Downloads" -Filter "*firebase-adminsdk*.json" -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $chave) { Write-Host "  Ainda não encontrei. Rode o assistente de novo depois de baixar." -ForegroundColor Red; exit 1 }
}
Get-Content $chave.FullName -Raw | Set-Clipboard
Write-Host "  O conteúdo da chave JÁ ESTÁ COPIADO (não precisa abrir o arquivo)." -ForegroundColor Green
Write-Host "  Vou abrir a página certa do GitHub. Nela:"
Write-Host "    1) No campo 'Name' digite:      FIREBASE_SA" -ForegroundColor White
Write-Host "    2) Clique no campo 'Secret' e aperte Ctrl+V" -ForegroundColor White
Write-Host "    3) Clique no botão verde 'Add secret'" -ForegroundColor White
Start-Process "$url/settings/secrets/actions/new"
Pausa "Quando aparecer FIREBASE_SA na lista de segredos do GitHub"
Set-Clipboard -Value " "
Write-Host "  Área de transferência limpa." -ForegroundColor DarkGray
$r = Read-Host "  Posso mandar o arquivo da chave para a Lixeira (recomendado)? Digite S e ENTER"
if ($r -match '^[sS]') {
  Add-Type -AssemblyName Microsoft.VisualBasic
  [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($chave.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin')
  Write-Host "  Chave enviada para a Lixeira. Esvazie a Lixeira depois." -ForegroundColor Green
}

Titulo "ETAPA 4 de 4 - Publicar as regras do banco e testar"
Write-Host "  Publicando as regras do banco (necessárias para salvar o celular de cada fiscal)..."
Push-Location $hosting
cmd /c "npx --yes firebase-tools deploy --only hosting,firestore:rules --project integra-1a1-1b1 2>&1" | Out-Host
Pop-Location
Write-Host ""
Write-Host "  Vou abrir a página de teste do robô no GitHub. Nela:"
Write-Host "    1) Clique no botão 'Run workflow' (à direita)" -ForegroundColor White
Write-Host "    2) Deixe modo = fiscais e 'Só mostrar' MARCADO" -ForegroundColor White
Write-Host "    3) Clique no botão verde 'Run workflow'" -ForegroundColor White
Write-Host "    4) Espere ~1 minuto, clique na execução que aparecer > 'avisar' > 'Enviar avisos'"
Write-Host "       e veja a lista de quem está pendente hoje."
Start-Process "$url/actions/workflows/avisos.yml"
Write-Host ""
Write-Host "  PRONTO! Falta só cada pessoa abrir o app no celular e tocar em  'ativar avisos'." -ForegroundColor Green
Pausa "Para fechar"
