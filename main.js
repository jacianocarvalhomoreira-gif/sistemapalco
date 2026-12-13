// SISTEMA PALCO - PROGRAMA PARA WINDOWS E MAC (ELECTRON)
const { app, BrowserWindow, Menu, dialog, protocol, net, screen, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const PASTA_APP = path.join(__dirname, 'app');
const ENDERECO_INICIAL = 'app://palco/index.html';
const ICONE = path.join(__dirname, 'build', 'icon.png');
const ehMac = process.platform === 'darwin';

let janelaPrincipal = null;

// O SISTEMA RODA EM UM ENDEREÇO PRÓPRIO E FIXO ("app://palco"), PARA AS MÚSICAS
// FICAREM SEMPRE GUARDADAS NO MESMO LUGAR E A TELA 2 CONVERSAR COM O PAINEL.
protocol.registerSchemesAsPrivileged([
    { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
]);

// SÓ PERMITE UM PROGRAMA ABERTO POR VEZ
if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (janelaPrincipal) {
            if (janelaPrincipal.isMinimized()) janelaPrincipal.restore();
            janelaPrincipal.focus();
        }
    });
    app.whenReady().then(iniciar);
}

function iniciar() {
    protocol.handle('app', (requisicao) => {
        const url = new URL(requisicao.url);
        let caminho = decodeURIComponent(url.pathname);
        if (!caminho || caminho === '/') caminho = '/index.html';
        const arquivo = path.normalize(path.join(PASTA_APP, caminho));
        if (!arquivo.startsWith(PASTA_APP)) {
            return new Response('NAO ENCONTRADO', { status: 404 });
        }
        return net.fetch(pathToFileURL(arquivo).toString());
    });

    montarMenu();
    criarJanelaPrincipal();
}

function criarJanelaPrincipal() {
    janelaPrincipal = new BrowserWindow({
        width: 1366,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        backgroundColor: '#000000',
        title: 'Sistema Palco',
        icon: ICONE,
        show: false,
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            spellcheck: false,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    janelaPrincipal.once('ready-to-show', () => {
        janelaPrincipal.maximize();
        janelaPrincipal.show();
    });

    janelaPrincipal.loadURL(ENDERECO_INICIAL);

    // NÃO DEIXA A JANELA SAIR DO SISTEMA (POR EXEMPLO, AO ARRASTAR UM ARQUIVO PARA DENTRO DELA)
    janelaPrincipal.webContents.on('will-navigate', (e, url) => {
        if (!url.startsWith('app://palco/')) e.preventDefault();
    });

    // TELA DE APRESENTAÇÃO: ABRE DIRETO NO TELÃO / PROJETOR QUANDO HOUVER UM SEGUNDO MONITOR
    janelaPrincipal.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:/i.test(url)) {
            shell.openExternal(url);
            return { action: 'deny' };
        }

        const telaPrincipal = screen.getDisplayMatching(janelaPrincipal.getBounds());
        const telaExterna = screen.getAllDisplays().find(d => d.id !== telaPrincipal.id);
        const destino = (telaExterna || telaPrincipal).bounds;

        return {
            action: 'allow',
            overrideBrowserWindowOptions: {
                x: destino.x,
                y: destino.y,
                width: destino.width,
                height: destino.height,
                backgroundColor: '#000000',
                title: 'Sistema Palco - Tela de Apresentação',
                icon: ICONE,
                autoHideMenuBar: true,
                webPreferences: {
                    contextIsolation: true,
                    nodeIntegration: false
                }
            }
        };
    });

    janelaPrincipal.webContents.on('did-create-window', (janela) => {
        janela.setMenuBarVisibility(false);
        if (!ehMac) janela.removeMenu();

        // A TELA DE APRESENTAÇÃO JÁ ABRE EM TELA CHEIA (SEM PRECISAR DE F11)
        // NO MAC USA A TELA CHEIA "SIMPLES": OCUPA O TELÃO NA HORA, SEM ANIMAÇÃO E SEM CRIAR OUTRA ÁREA DE TRABALHO
        const telaCheia = (ligar) => {
            if (janela.isDestroyed()) return;
            if (ehMac) janela.setSimpleFullScreen(ligar);
            else janela.setFullScreen(ligar);
        };
        const estaEmTelaCheia = () => ehMac ? janela.isSimpleFullScreen() : janela.isFullScreen();

        setTimeout(() => telaCheia(true), 150);

        // ESC SAI DA TELA CHEIA; F11 LIGA / DESLIGA
        janela.webContents.on('before-input-event', (evento, tecla) => {
            if (tecla.type !== 'keyDown') return;
            if (tecla.key === 'Escape' && estaEmTelaCheia()) {
                evento.preventDefault();
                telaCheia(false);
            } else if (tecla.key === 'F11') {
                evento.preventDefault();
                telaCheia(!estaEmTelaCheia());
            }
        });
    });

    // FECHOU O PAINEL: FECHA TAMBÉM A TELA DE APRESENTAÇÃO E ENCERRA O PROGRAMA
    janelaPrincipal.on('closed', () => {
        janelaPrincipal = null;
        BrowserWindow.getAllWindows().forEach(j => j.destroy());
        app.quit();
    });
}

app.on('window-all-closed', () => app.quit());

// ---------------------------------------------------------------------------
// MENSAGENS (alert / confirm) COM A JANELA NATIVA DO SISTEMA.
// DEPOIS DE CADA MENSAGEM, DEVOLVE O TECLADO PARA A JANELA (CORRIGE O "TRAVAMENTO" NO WINDOWS).
// ---------------------------------------------------------------------------
function devolverFoco(janela) {
    if (!janela || janela.isDestroyed()) return;
    setTimeout(() => {
        if (janela.isDestroyed()) return;
        janela.blur();
        janela.focus();
        janela.webContents.focus();
    }, 50);
}

ipcMain.on('palco-alerta', (evento, mensagem) => {
    const janela = BrowserWindow.fromWebContents(evento.sender);
    dialog.showMessageBoxSync(janela, {
        type: 'info',
        title: 'Sistema Palco',
        message: String(mensagem),
        buttons: ['OK']
    });
    devolverFoco(janela);
    evento.returnValue = true;
});

ipcMain.on('palco-confirmar', (evento, mensagem) => {
    const janela = BrowserWindow.fromWebContents(evento.sender);
    const resposta = dialog.showMessageBoxSync(janela, {
        type: 'question',
        title: 'Sistema Palco',
        message: String(mensagem),
        buttons: ['OK', 'Cancelar'],
        defaultId: 0,
        cancelId: 1
    });
    devolverFoco(janela);
    evento.returnValue = resposta === 0;
});

// ---------------------------------------------------------------------------
// IMPORTAR MÚSICAS DE UM ARQUIVO "sistema_palco.html" GERADO PELO BOTÃO "SALVAR TUDO NO COMPUTADOR"
// ---------------------------------------------------------------------------
async function importarMusicas() {
    if (!janelaPrincipal) return;

    const desbloqueado = await janelaPrincipal.webContents.executeJavaScript(
        "(() => { const l = document.getElementById('loginScreen'); return !l || l.style.display === 'none'; })()"
    );
    if (!desbloqueado) {
        dialog.showMessageBox(janelaPrincipal, {
            type: 'warning',
            title: 'Sistema Palco',
            message: 'Entre com a sua senha antes de importar as músicas.'
        });
        return;
    }

    const escolha = await dialog.showOpenDialog(janelaPrincipal, {
        title: 'Escolha o arquivo salvo do Sistema Palco',
        properties: ['openFile'],
        filters: [{ name: 'Sistema Palco', extensions: ['html', 'htm'] }]
    });
    if (escolha.canceled || !escolha.filePaths[0]) return;

    let dados;
    try {
        const conteudo = fs.readFileSync(escolha.filePaths[0], 'utf8');
        const achado = conteudo.match(/<script[^>]*id="dadosEmbutidos"[^>]*>([\s\S]*?)<\/script>/i);
        if (!achado) throw new Error('SEM DADOS');
        dados = JSON.parse(achado[1]);
        if (!dados || typeof dados !== 'object') throw new Error('DADOS INVALIDOS');
    } catch (erro) {
        dialog.showMessageBox(janelaPrincipal, {
            type: 'error',
            title: 'Sistema Palco',
            message: 'Este arquivo não tem músicas salvas.',
            detail: 'Use um arquivo criado pelo botão "SALVAR TUDO NO COMPUTADOR".'
        });
        return;
    }

    const qtd = Array.isArray(dados.nomes) ? dados.nomes.length : 0;
    const confirma = await dialog.showMessageBox(janelaPrincipal, {
        type: 'question',
        title: 'Sistema Palco',
        buttons: ['Importar', 'Cancelar'],
        defaultId: 0,
        cancelId: 1,
        message: `Importar ${qtd} música(s), os repertórios, o logo e os avisos deste arquivo?`,
        detail: 'As músicas que estão no programa agora serão substituídas pelas do arquivo.'
    });
    if (confirma.response !== 0) return;

    const pacote = JSON.stringify({
        musicas: JSON.stringify(dados.musicas || {}),
        nomes: JSON.stringify(dados.nomes || []),
        logo: dados.logo || '',
        repertorio: dados.repertorio || '',
        avisoAutoridades: typeof dados.avisoAutoridades === 'string' ? dados.avisoAutoridades : null,
        avisoEmergencia: typeof dados.avisoEmergencia === 'string' ? dados.avisoEmergencia : null,
        repertorios: dados.repertorios && typeof dados.repertorios === 'object' ? JSON.stringify(dados.repertorios) : null,
        repertorioAtual: typeof dados.repertorioAtual === 'string' ? dados.repertorioAtual : '',
        velocidades: dados.velocidades && typeof dados.velocidades === 'object' ? JSON.stringify(dados.velocidades) : null
    });

    await janelaPrincipal.webContents.executeJavaScript(`(() => {
        const d = ${pacote};
        localStorage.setItem('palco_musicas', d.musicas);
        localStorage.setItem('palco_nomes', d.nomes);
        localStorage.setItem('palco_logo', d.logo);
        localStorage.setItem('palco_repertorio_html', d.repertorio);
        if (d.repertorios !== null) {
            localStorage.setItem('palco_repertorios', d.repertorios);
            localStorage.setItem('palco_repertorio_atual', d.repertorioAtual);
        } else {
            // BACKUP ANTIGO (UM SÓ REPERTÓRIO): O SISTEMA CONVERTE SOZINHO AO ABRIR
            localStorage.removeItem('palco_repertorios');
            localStorage.removeItem('palco_repertorio_atual');
        }
        if (d.avisoAutoridades !== null) localStorage.setItem('palco_aviso_autoridades', d.avisoAutoridades);
        if (d.avisoEmergencia !== null) localStorage.setItem('palco_aviso_emergencia', d.avisoEmergencia);
        if (d.velocidades !== null) localStorage.setItem('palco_velocidades', d.velocidades);
    })()`);

    janelaPrincipal.webContents.reload();
    devolverFoco(janelaPrincipal);
}

// ---------------------------------------------------------------------------
// MENU
// ---------------------------------------------------------------------------
function montarMenu() {
    const modelo = [];

    if (ehMac) {
        modelo.push({
            label: 'Sistema Palco',
            submenu: [
                { role: 'about', label: 'Sobre o Sistema Palco' },
                { type: 'separator' },
                { role: 'hide', label: 'Ocultar' },
                { role: 'hideOthers', label: 'Ocultar outros' },
                { type: 'separator' },
                { role: 'quit', label: 'Sair' }
            ]
        });
    }

    modelo.push({
        label: 'Arquivo',
        submenu: [
            { label: 'Importar músicas de um arquivo salvo...', click: importarMusicas },
            { type: 'separator' },
            ehMac ? { role: 'close', label: 'Fechar janela' } : { role: 'quit', label: 'Sair' }
        ]
    });

    // NECESSÁRIO NO MAC PARA COPIAR / COLAR FUNCIONAR NO EDITOR
    modelo.push({
        label: 'Editar',
        submenu: [
            { role: 'undo', label: 'Desfazer' },
            { role: 'redo', label: 'Refazer' },
            { type: 'separator' },
            { role: 'cut', label: 'Recortar' },
            { role: 'copy', label: 'Copiar' },
            { role: 'paste', label: 'Colar' },
            { role: 'selectAll', label: 'Selecionar tudo' }
        ]
    });

    modelo.push({
        label: 'Exibir',
        submenu: [
            { role: 'reload', label: 'Recarregar' },
            { type: 'separator' },
            { role: 'resetZoom', label: 'Tamanho normal' },
            { role: 'zoomIn', label: 'Aumentar' },
            { role: 'zoomOut', label: 'Diminuir' },
            { type: 'separator' },
            { role: 'togglefullscreen', label: 'Tela cheia' }
        ]
    });

    Menu.setApplicationMenu(Menu.buildFromTemplate(modelo));
}
