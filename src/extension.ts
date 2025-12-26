import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';


interface SnippetPickItem extends vscode.QuickPickItem {
    code: string;
}


class SnippetItem extends vscode.TreeItem {
    code: string;
    constructor(snippet: any) {
        super(snippet.name, vscode.TreeItemCollapsibleState.None);
        this.description = snippet.category;
        this.code = snippet.code;
        this.contextValue = 'snippetItem';
    }
}

/**
 * TreeDataProvider
 */
class SnippetProvider implements vscode.TreeDataProvider<SnippetItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<SnippetItem | undefined | null | void> =
        new vscode.EventEmitter<SnippetItem | undefined | null | void>();
    readonly onDidChangeTreeData: vscode.Event<SnippetItem | undefined | null | void> =
        this._onDidChangeTreeData.event;

    constructor(private file: string) {}

    refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    getTreeItem(element: SnippetItem): vscode.TreeItem {
        return element;
    }

    getChildren(): Thenable<SnippetItem[]> {
        if (!fs.existsSync(this.file)) return Promise.resolve([]);
        const data = JSON.parse(fs.readFileSync(this.file, 'utf-8'));
        return Promise.resolve(data.map((s: any) => new SnippetItem(s)));
    }
}

export function activate(context: vscode.ExtensionContext) {
    console.log('La extensión "snippet-vault" está activa');

    const snippetsFile = path.join(context.globalStorageUri.fsPath, 'snippets.json');

    if (!fs.existsSync(context.globalStorageUri.fsPath)) {
        fs.mkdirSync(context.globalStorageUri.fsPath, { recursive: true });
    }

    if (!fs.existsSync(snippetsFile)) {
        fs.writeFileSync(snippetsFile, JSON.stringify([]));
    }

    const snippetProvider = new SnippetProvider(snippetsFile);
    vscode.window.registerTreeDataProvider('codeVaultView', snippetProvider);

    const saveSnippet = vscode.commands.registerCommand('snippet-vault.saveSnippet', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return vscode.window.showErrorMessage('Abre un archivo y selecciona código');

        const selection = editor.selection;
        const code = editor.document.getText(selection);
        if (!code.trim()) return vscode.window.showErrorMessage('Selecciona un fragmento de código antes de guardar');

        const name = await vscode.window.showInputBox({ prompt: 'Nombre del snippet' });
        if (!name) return;

        const category = (await vscode.window.showInputBox({ prompt: 'Categoría (ej: Flask, FastAPI, Utils)' })) || 'Sin categoría';

        const snippets = JSON.parse(fs.readFileSync(snippetsFile, 'utf-8'));
        snippets.push({ name, category, code, createdAt: new Date().toISOString() });
        fs.writeFileSync(snippetsFile, JSON.stringify(snippets, null, 2));

        vscode.window.showInformationMessage(`Snippet "${name}" guardado en categoría "${category}"`);
        snippetProvider.refresh();
    });

    const insertSnippet = vscode.commands.registerCommand('snippet-vault.insertSnippet', async () => {
        const snippets = JSON.parse(fs.readFileSync(snippetsFile, 'utf-8'));
        if (snippets.length === 0) return vscode.window.showInformationMessage('No hay snippets guardados');

        const items: SnippetPickItem[] = snippets.map((s: any) => ({
            label: s.name,
            description: s.category,
            detail: 'Click para insertar el snippet',
            code: s.code,
        }));

        const selected = await vscode.window.showQuickPick(items, { placeHolder: 'Selecciona un snippet para insertar', matchOnDescription: true, matchOnDetail: true });
        if (!selected) return;

        const editor = vscode.window.activeTextEditor;
        if (!editor) return;
        editor.edit((editBuilder) => editBuilder.insert(editor.selection.active, selected.code));
    });

    const insertFromTree = vscode.commands.registerCommand('snippet-vault.insertFromTree', (item: SnippetItem) => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) return;
        editor.edit((editBuilder) => editBuilder.insert(editor.selection.active, item.code));
    });

    context.subscriptions.push(saveSnippet, insertSnippet, insertFromTree);
}

export function deactivate() {}
