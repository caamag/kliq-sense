import io

from app.routes.company import sniff_image
from conftest import NPS_BODY, register

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
SVG = b'<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>'


def upload(client, auth, data, name="logo.png"):
    return client.post("/api/company/logo", headers=auth, data={"file": (io.BytesIO(data), name)},
                       content_type="multipart/form-data")


def test_sniff_image_by_content():
    assert sniff_image(PNG) == "image/png"
    assert sniff_image(b"\xff\xd8\xff\xe0rest") == "image/jpeg"
    assert sniff_image(b"RIFF\x00\x00\x00\x00WEBPVP8 ") == "image/webp"
    assert sniff_image(SVG) == "image/svg+xml"
    assert sniff_image(b"  <svg></svg>") == "image/svg+xml"
    assert sniff_image(b"<html><script>alert(1)</script>") is None
    assert sniff_image(b"GIF89a") is None


def test_get_and_update_company(client, auth):
    res = client.get("/api/company", headers=auth)
    assert res.status_code == 200
    assert res.json["name"] == "Empresa A" and res.json["logoUrl"] is None and res.json["logoSource"] is None

    res = client.put("/api/company", headers=auth,
                     json={"name": "  Loja Nova ", "description": "Café e padaria", "logoUrl": "https://x.com/l.png"})
    assert res.status_code == 200
    assert res.json["name"] == "Loja Nova" and res.json["description"] == "Café e padaria"
    assert res.json["logoUrl"] == "https://x.com/l.png" and res.json["logoSource"] == "url"

    # Salvar de novo com o mesmo link mantém a logo
    res = client.put("/api/company", headers=auth, json={"name": "Loja Nova", "logoUrl": "https://x.com/l.png"})
    assert res.json["logoSource"] == "url"
    # Sem a chave logoUrl a logo não muda
    res = client.put("/api/company", headers=auth, json={"name": "Loja Nova"})
    assert res.json["logoSource"] == "url"
    # Link apagado remove a logo
    res = client.put("/api/company", headers=auth, json={"name": "Loja Nova", "logoUrl": ""})
    assert res.json["logoUrl"] is None

    me = client.get("/api/auth/me", headers=auth)
    assert me.json["company"]["name"] == "Loja Nova"


def test_update_company_validation(client, auth):
    assert client.put("/api/company", headers=auth, data="x", content_type="text/plain").status_code == 400
    res = client.put("/api/company", headers=auth, json={"name": ""})
    assert res.status_code == 422 and res.json["error"]["field"] == "name"
    res = client.put("/api/company", headers=auth, json={"name": "A", "logoUrl": "javascript:alert(1)"})
    assert res.status_code == 422 and res.json["error"]["code"] == "invalid_logo_url"
    assert client.get("/api/company").status_code == 401


def test_upload_serve_and_remove_logo(client, auth):
    res = upload(client, auth, PNG)
    assert res.status_code == 200 and res.json["logoSource"] == "file"
    src = res.json["logoUrl"]
    assert src.startswith("/api/public/companies/")

    img = client.get(src)
    assert img.status_code == 200 and img.data == PNG and img.mimetype == "image/png"
    assert "sandbox" in img.headers["Content-Security-Policy"]
    assert img.headers["X-Content-Type-Options"] == "nosniff"

    # Um link novo substitui o arquivo
    res = client.put("/api/company", headers=auth, json={"name": "Empresa A", "logoUrl": "https://x.com/l.png"})
    assert res.json["logoSource"] == "url"
    assert client.get(src.split("?")[0]).status_code == 404

    # Apagar o link quando a logo é um arquivo não remove o arquivo
    upload(client, auth, SVG, "logo.svg")
    res = client.put("/api/company", headers=auth, json={"name": "Empresa A", "logoUrl": ""})
    assert res.json["logoSource"] == "file"

    res = client.delete("/api/company/logo", headers=auth)
    assert res.json["logoUrl"] is None
    assert client.get("/api/public/companies/nao-existe/logo").status_code == 404


def test_upload_rejects_bad_files(client, auth):
    res = client.post("/api/company/logo", headers=auth, data={}, content_type="multipart/form-data")
    assert res.status_code == 422 and res.json["error"]["code"] == "logo_required"
    res = upload(client, auth, b"<html>oi</html>", "x.png")
    assert res.status_code == 422 and res.json["error"]["code"] == "logo_invalid_type"
    res = upload(client, auth, PNG + b"\x00" * (2 * 1024 * 1024))
    assert res.status_code == 413 and res.json["error"]["code"] == "logo_too_large"


def test_request_body_limit(client, auth):
    res = upload(client, auth, b"\x00" * (4 * 1024 * 1024))
    assert res.status_code == 413 and res.json["error"]["code"] == "logo_too_large"


def test_public_survey_shows_company_branding(client, auth):
    upload(client, auth, PNG)
    client.put("/api/company", headers=auth, json={"name": "Café Bom", "description": "Desde 1990"})
    tpl = client.post("/api/templates", headers=auth, json=NPS_BODY).json
    res = client.get(f"/api/public/surveys/{tpl['shareToken']}")
    company = res.json["company"]
    assert company["name"] == "Café Bom" and company["description"] == "Desde 1990"
    assert company["logoUrl"].startswith("/api/public/companies/")


def test_companies_are_isolated(client, auth):
    other = register(client, email="bia@outra.com", company="Outra")
    client.put("/api/company", headers=other, json={"name": "Outra Mudada"})
    assert client.get("/api/company", headers=auth).json["name"] == "Empresa A"
