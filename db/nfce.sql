DROP TABLE IF EXISTS nfce_items;
DROP TABLE IF EXISTS nfce;

CREATE TABLE nfce (
    id BINARY(16) PRIMARY KEY,

    access_key BINARY(32) NOT NULL UNIQUE,
    company_name VARCHAR(128) NOT NULL,
    cnpj CHAR(14) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(64) NOT NULL,
    uf CHAR(2) NOT NULL,
    issued_at DATETIME NOT NULL,
	-- created_at está incorporado ao UUIDv7 do id, permitindo recuperar a data e o horário de criação.

    receive_gift_1 TINYINT NOT NULL DEFAULT 1,
    receive_gift_2 TINYINT NOT NULL DEFAULT 0
);

CREATE TABLE nfce_items (
    id BINARY(16) PRIMARY KEY,

    gtin VARCHAR(14),
    nf_id BINARY(16) NOT NULL,
    product_ncm VARCHAR(8) NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    quantity DECIMAL(12, 4) NOT NULL,
    unit VARCHAR(10) NOT NULL,
    unit_price DECIMAL(15, 6) NOT NULL
);

-- Índices secundários: todos definidos após a criação das tabelas.

-- Filtros por UF/cidade e consultas que agregam/ordenam por issued_at.
CREATE INDEX idx_uf_city_issued
    ON nfce (uf, city, issued_at);

-- Busca por GTIN e associação com a NFC-e.
CREATE INDEX idx_items_gtin_nfid
    ON nfce_items (gtin, nf_id);

-- Busca de itens por NFC-e; também suporta a chave estrangeira nf_id.
CREATE INDEX idx_items_nf_id
    ON nfce_items (nf_id);

-- Restrições adicionadas depois dos índices para evitar índices implícitos duplicados.
ALTER TABLE nfce_items
    ADD CONSTRAINT fk_items_nfce
    FOREIGN KEY (nf_id) REFERENCES nfce(id) ON DELETE CASCADE;

-- Atualiza as estatísticas das tabelas para que o otimizador do TiDB
-- escolha os planos de execução mais eficientes para as consultas.
ANALYZE TABLE nfce;
ANALYZE TABLE nfce_items;