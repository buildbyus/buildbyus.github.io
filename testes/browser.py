"""Usa o site como uma pessoa, com um projeto que tem quatro páginas. Uso: python testes/browser.py [chromium firefox webkit]"""
import json
import os
import re
import subprocess
import sys
import tempfile

from playwright.sync_api import expect, sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://buildbyus.github.io"
PAGINAS = [("ana", "jogo", "Reino", ["jogo"], 5), ("rui", "som", "Banda sonora", ["música"], 3), ("eva", "arte", "Desenhos", ["arte"], 2), ("rui", "letra", "As letras", ["escrita"], 1)]
# O rui tem duas páginas: ficam seguidas, antes da eva, apesar de a segunda ser a mais nova.
FRENTE = ".monte > .projeto:first-child > a"


def criar(pasta):
    projetos = {}
    for i, (dono, slug, nome, tags, visitas) in enumerate(PAGINAS):
        sitio = os.path.join(pasta, "repos", dono, slug)
        os.makedirs(sitio)
        with open(os.path.join(sitio, "project.json"), "w", encoding="utf-8") as f:
            json.dump({"publish": True, "language": "pt", "name": nome, "tags": tags, "links": [{"text": "Jogar", "url": "https://jogo.pt"}]}, f)
        with open(os.path.join(sitio, "page.md"), "w", encoding="utf-8") as f:
            f.write("Uma linha de texto.\n\n" * (4 + 12 * i))
        projetos[f"{dono}/{slug}"] = {"desde": f"2026-01-0{i + 1}", "visitas": visitas, "aberturas": 0, "downloads": None}
    projetos["eva/arte"].update(contador="eva/desenhos", antigos=["eva/desenhos"])  # a eva mudou o nome da pasta
    for nome, dados in (("aprovados.json", {"pessoas": sorted({p[0] for p in PAGINAS})}), ("estado.json", {"repos": {}, "projetos": projetos})):
        with open(os.path.join(pasta, nome), "w", encoding="utf-8") as f:
            json.dump(dados, f)
    codigo = "const { gerar } = await import('./gerador/gerar.mjs'); const p = process.argv[1]; await gerar({ repos: p + '/repos', saida: p + '/site', aprovados: p + '/aprovados.json', estado: p + '/estado.json' });"
    subprocess.run(["node", "--input-type=module", "-e", codigo, pasta], cwd=RAIZ, check=True)
    return os.path.join(pasta, "site")


def textos_antigos(playwright, nome, site):
    """Quem tem guardado um lingua.js antigo, sem uma hashtag nova, tem de ver a página na mesma."""
    browser = getattr(playwright, nome).launch()
    p = browser.new_page(locale="pt-PT")

    def responder(rota):
        caminho = rota.request.url.split("buildbyus.github.io", 1)[1].split("?")[0]
        ficheiro = site + caminho + ("index.html" if caminho.endswith("/") else "")
        if caminho == "/lingua.js":
            with open(ficheiro, encoding="utf-8") as f:
                texto = f.read()
            assert "tag:game" in texto
            return rota.fulfill(body=texto.replace("tag:game", "tag:antiga").replace('"quem_fez"', '"outro"'), content_type="text/javascript")
        rota.fulfill(path=ficheiro) if os.path.isfile(ficheiro) else rota.fulfill(status=404)
    p.route("**/*", lambda r: r.fulfill(status=404))
    p.route(SITE + "/**", responder)
    p.goto(SITE + "/p/ana/jogo/")
    expect(p.locator("article.atual h1")).to_be_visible()
    expect(p.locator("article.atual .etiquetas a").first).to_have_text("#game")  # fica em inglês, como veio
    print(f"OK {nome}, com textos antigos", flush=True)
    browser.close()


def experimentar(playwright, nome, site):
    browser = getattr(playwright, nome).launch()
    erros, contados = [], []

    def responder(rota):
        caminho = rota.request.url.split("buildbyus.github.io", 1)[1].split("?")[0]
        ficheiro = site + caminho + ("index.html" if caminho.endswith("/") else "")
        rota.fulfill(path=ficheiro) if os.path.isfile(ficheiro) else rota.fulfill(status=404)

    def contar(rota):
        if "/hit/" in rota.request.url:
            contados.append(rota.request.url.rsplit("/", 1)[1])
        rota.fulfill(status=404, json={}, headers={"Access-Control-Allow-Origin": "*"})

    for largura, altura in ((390, 844), (1366, 768)):
        contexto = browser.new_context(viewport={"width": largura, "height": altura}, locale="pt-PT")
        contexto.route(SITE + "/**", responder)
        contexto.route("https://abacus.jasoncameron.dev/**", contar)
        contexto.route("https://github.com/**", lambda r: r.fulfill(body='<svg xmlns="http://www.w3.org/2000/svg"/>', content_type="image/svg+xml"))
        p = contexto.new_page()
        p.on("pageerror", lambda erro: erros.append(str(erro)))
        p.goto(SITE + "/projects/")
        expect(p.locator(".monte")).to_have_count(1)
        expect(p.locator(".etiqueta")).to_have_text("4 páginas")
        expect(p.locator(FRENTE)).to_have_attribute("href", "/p/ana/jogo/")
        expect(p.locator(FRENTE + " .contas")).to_contain_text("11 visitas")
        p.locator("[name=q]").fill("banda")
        expect(p.locator(FRENTE)).to_have_attribute("href", "/p/rui/som/")
        p.locator("[name=q]").fill("")
        expect(p.locator(FRENTE)).to_have_attribute("href", "/p/ana/jogo/")
        p.locator(FRENTE).click()
        expect(p.locator(".paginas.prontas > article")).to_have_count(4)
        contados.clear()
        p.locator(".separadores a").nth(1).click()
        expect(p).to_have_url(SITE + "/p/rui/som/")
        expect(p.locator("article.atual h1")).to_have_text("Banda sonora")
        # Deslizar: o browser encosta sempre à página mais perto.
        for destino, dono in (("/p/rui/letra/", "rui"), ("/p/eva/arte/", "eva")):
            p.evaluate("document.querySelector('.paginas').scrollBy({ left: document.querySelector('.paginas').clientWidth * .8, behavior: 'smooth' })")
            expect(p).to_have_url(SITE + destino)
            expect(p.locator(".separadores [aria-current]")).to_have_text(dono)
        expect(p.locator(".separadores [aria-current]")).to_have_text("eva")
        p.wait_for_timeout(300)
        caixa = p.locator("article.atual").bounding_box()
        fila = p.locator(".moldura").bounding_box()
        assert abs(caixa["x"] - fila["x"]) < 2 and abs(caixa["height"] - fila["height"]) < 2, (caixa, fila)
        assert contados == ["rui.som", "rui.letra", "eva.desenhos"], contados
        p.locator("article.atual .coracao").click()
        p.go_back()
        expect(p).to_have_url(re.compile("/projects/"))
        expect(p.locator(FRENTE)).to_have_attribute("href", "/p/eva/arte/")
        p.locator(".monte > .projeto:first-child .coracao").click()
        expect(p.locator(FRENTE)).to_have_attribute("href", "/p/ana/jogo/")
        for caminho in ("/", "/projects/", "/p/eva/arte/", "/people/eva/"):
            p.goto(SITE + caminho)
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), (caminho, largura)
        # O endereço e o favorito de antes de a eva mudar o nome da pasta
        p.goto(SITE + "/p/eva/desenhos/")
        expect(p).to_have_url(SITE + "/p/eva/arte/")
        p.evaluate("localStorage.setItem('favoritos', JSON.stringify(['eva/desenhos']))")
        p.goto(SITE + "/")
        expect(p.locator(".projeto > a[href='/p/eva/arte/']")).to_be_visible()
        assert p.evaluate("localStorage.getItem('favoritos')") == '["eva/arte"]'
        # Uma das páginas não vem: as outras continuam a deslizar e o nome dela é um link normal
        contexto.route(SITE + "/p/rui/som/", lambda r: r.abort() if r.request.resource_type == "fetch" else responder(r))
        p.goto(SITE + "/p/ana/jogo/")
        expect(p.locator(".paginas.prontas > article")).to_have_count(3)
        p.locator(".separadores a").nth(2).click()
        expect(p).to_have_url(SITE + "/p/eva/arte/")
        p.locator(".separadores a").nth(1).click()
        expect(p.locator("article.atual h1")).to_have_text("Banda sonora")
        contexto.close()
    assert not erros, erros
    print(f"OK {nome} {browser.version}", flush=True)
    browser.close()


if __name__ == "__main__":
    with sync_playwright() as pw, tempfile.TemporaryDirectory() as temporaria:
        feito = criar(temporaria)
        for qual in sys.argv[1:] or ["chromium", "firefox", "webkit"]:
            experimentar(pw, qual, feito)
            textos_antigos(pw, qual, feito)
