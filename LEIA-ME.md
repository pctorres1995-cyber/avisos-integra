# Avisos no celular — App Integra (plano gratuito)

O robô roda no **GitHub Actions** (grátis) de segunda a sábado:
- **14h** → cada fiscal escalado que ainda não lançou nada no dia recebe "⏰ Lançamento pendente".
- **16h** → Paulo, Filipe e Nathalia recebem "📋 N fiscal(is) sem lançamento" (tocando, abre a aba Pendências).

Só recebe quem tocou em **🔔 ativar avisos** no app, no próprio celular.

## Configuração (uma vez só)

> **Atalho:** o assistente `configurar_github.ps1` faz as etapas 3 e 4 sozinho (envio, segredo, regras e teste):
> `powershell -ExecutionPolicy Bypass -File "C:\Users\PauloCesarTorresdeFr\Desktop\CLAUDE\avisos_push\configurar_github.ps1"`

### 1. Chave pública dos avisos (VAPID) — Console do Firebase
1. https://console.firebase.google.com → projeto **integra-1a1-1b1** → ⚙️ **Configurações do projeto** → aba **Cloud Messaging**.
2. Em **Configuração da Web → Certificados push da Web**, clique em **Gerar par de chaves**.
3. Copie a chave (começa com `B…`, ~88 caracteres) e envie ao Claude. Ela é pública e vai dentro do app (`const VAPID_KEY`).

### 2. Chave da conta de serviço (secreta) — Console do Firebase
1. Mesma tela de Configurações → aba **Contas de serviço** → **Gerar nova chave privada** → baixa um `.json`.
2. **Não envie esse arquivo a ninguém nem coloque em pasta compartilhada.** Ele dá acesso total ao banco.

### 3. Repositório no GitHub
1. Crie uma conta em https://github.com (pode usar o e-mail da TPF).
2. **New repository** → nome `avisos-integra` → marque **Private** → Create.
3. Na página do repositório: **Settings → Secrets and variables → Actions → New repository secret**
   - Name: `FIREBASE_SA`
   - Secret: abra o `.json` do passo 2 no Bloco de Notas, copie **todo** o conteúdo e cole aqui → Add secret.
   - Depois disso, apague o `.json` do computador (o GitHub guarda criptografado).
4. Enviar esta pasta para o repositório (no PowerShell, trocando SEU-USUARIO):
   ```
   cd "C:\Users\PauloCesarTorresdeFr\Desktop\CLAUDE\avisos_push"
   git remote add origin https://github.com/SEU-USUARIO/avisos-integra.git
   git push -u origin main
   ```
   (na 1ª vez o Windows abre a janela de login do GitHub.)

### 4. Testar
- No GitHub: aba **Actions** → **Avisos de lançamento** → **Run workflow** → modo `fiscais`, "Só mostrar" marcado → Run.
- Abra a execução: o registro mostra quem está pendente e quem receberia. Sem "Só mostrar", envia de verdade.

## Quando a equipe mudar
A lista `equipe.json` é gerada sozinha a partir da lista USERS do app. Depois de mudar a equipe:
```
cd "C:\Users\PauloCesarTorresdeFr\Desktop\CLAUDE\avisos_push"; git add -A; git commit -m "equipe atualizada"; git push
```

## Observações
- Android (Chrome ou app instalado): funciona. iPhone: só com o app **instalado na tela inicial** e iOS 16.4+.
- Feriados não são considerados (o aviso sai normalmente).
- Custo: o repositório privado usa ~1 min por execução — bem abaixo dos 2.000 min/mês grátis do GitHub.
- Teste da regra sem enviar nada: `node teste_logica.js`.

## Backup diário e uso do banco (desde 18/12/2026)
- Robô `backup_uso.js`, workflow "Backup diário e uso do banco" (`.github/workflows/backup.yml`): roda todo dia às 03h.
- Copia todas as coleções **sem as fotos** para `backup_AAAA-MM-DD.json.gz`. O arquivo fica 30 dias em Actions → execução do dia → **Artifacts**.
- Conta os documentos de cada coleção (fotos inclusive), estima o espaço usado e grava em `sistema/uso`. O admin vê o quadro em Gerencial → "📦 Uso do banco e backup" e recebe aviso no app acima de 70% do limite gratuito (1 GB) ou se o backup parar por mais de 2 dias.
- Teste local sem banco: `node backup_uso.js --simular`.
- Para restaurar: baixar o artifact, descompactar (`.gz`) e reenviar os documentos com um script — pedir ao Claude.
