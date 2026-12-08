-- =========================================================================
-- Script SQL para Massa de Dados no TiDB
-- GTIN-14 com '0' à esquerda, UPPERCASE e CNPJs mapeados
-- =========================================================================

SET SESSION cte_max_recursion_depth = 200000;
SET SESSION tidb_batch_insert = 1;

-- =========================================================================
-- 1. Inserir 10.000 Notas Fiscais (nfce)
-- =========================================================================

INSERT INTO nfce (
    id,
    access_key,
    company_name,
    cnpj,
    address,
    city,
    uf,
    issued_at,
    receive_gift_1,
    receive_gift_2
)
WITH RECURSIVE cte AS (
    SELECT 1 AS inv_seq
    UNION ALL
    SELECT inv_seq + 1
    FROM cte
    WHERE inv_seq < 10000
)
SELECT
    UNHEX(MD5(CONCAT('nf_id_', inv_seq))) AS id,
    UNHEX(MD5(CONCAT('access_key_', inv_seq))) AS access_key,

    CASE (inv_seq MOD 4)
        WHEN 0 THEN 'SUPERMERCADO MUFFATO'
        WHEN 1 THEN 'SUPERMERCADO SCHINCARIOL'
        WHEN 2 THEN 'MERCADO TOLEDO LTDA'
        ELSE 'SUPERMERCADO BOM DIA'
    END AS company_name,

    CASE (inv_seq MOD 4)
        WHEN 0 THEN '76106673000104'
        WHEN 1 THEN '12345678000190'
        WHEN 2 THEN '98765432000111'
        ELSE '55443322000155'
    END AS cnpj,

    CONCAT(
        'RUA PARIGOT DE SOUZA, ',
        100 + (inv_seq MOD 2000)
    ) AS address,

    'TOLEDO' AS city,
    'PR' AS uf,

    DATE_SUB(
        NOW(),
        INTERVAL (inv_seq MOD 365) DAY
    ) - INTERVAL MOD(inv_seq * 7919, 86400) SECOND AS issued_at,

    1 AS receive_gift_1,
    0 AS receive_gift_2

FROM cte;

-- =========================================================================
-- 2. Inserir 100.000 Itens com GTIN-14
-- =========================================================================

INSERT INTO nfce_items (
    id,
    gtin,
    nf_id,
    product_ncm,
    product_name,
    quantity,
    unit,
    unit_price
)
WITH RECURSIVE numbers AS (
    SELECT 1 AS n
    UNION ALL
    SELECT n + 1
    FROM numbers
    WHERE n < 100000
),
base_gen AS (
    SELECT
        n,
        FLOOR((n - 1) / 10) + 1 AS inv_seq,
        MOD(n, 12) + 1 AS prod_index,
        CONCAT(
            '789',
            LPAD(100000000 + (n MOD 90000000), 9, '0')
        ) AS d12
    FROM numbers
),
gtin_calc AS (
    SELECT
        n,
        inv_seq,
        prod_index,
        d12,
        (
            CAST(SUBSTRING(d12, 1, 1) AS UNSIGNED) * 1 +
            CAST(SUBSTRING(d12, 2, 1) AS UNSIGNED) * 3 +
            CAST(SUBSTRING(d12, 3, 1) AS UNSIGNED) * 1 +
            CAST(SUBSTRING(d12, 4, 1) AS UNSIGNED) * 3 +
            CAST(SUBSTRING(d12, 5, 1) AS UNSIGNED) * 1 +
            CAST(SUBSTRING(d12, 6, 1) AS UNSIGNED) * 3 +
            CAST(SUBSTRING(d12, 7, 1) AS UNSIGNED) * 1 +
            CAST(SUBSTRING(d12, 8, 1) AS UNSIGNED) * 3 +
            CAST(SUBSTRING(d12, 9, 1) AS UNSIGNED) * 1 +
            CAST(SUBSTRING(d12, 10, 1) AS UNSIGNED) * 3 +
            CAST(SUBSTRING(d12, 11, 1) AS UNSIGNED) * 1 +
            CAST(SUBSTRING(d12, 12, 1) AS UNSIGNED) * 3
        ) AS sum_val
    FROM base_gen
)
SELECT
    UNHEX(MD5(CONCAT('item_id_', n))) AS id,

    CONCAT(
        '0',
        d12,
        (10 - (sum_val MOD 10)) MOD 10
    ) AS gtin,

    UNHEX(MD5(CONCAT('nf_id_', inv_seq))) AS nf_id,
    LPAD(100000 + (n MOD 900000), 8, '0') AS product_ncm,

    CASE prod_index
        WHEN 1  THEN 'LEITE INTEGRAL LONGA VIDA 1L'
        WHEN 2  THEN 'ARROZ BRANCO TIPO 1 5KG'
        WHEN 3  THEN 'FEIJAO PRETO CARIOCA 1KG'
        WHEN 4  THEN 'ACUCAR CRISTAL 5KG'
        WHEN 5  THEN 'OLEO DE SOJA 900ML'
        WHEN 6  THEN 'CAFE TORRADO E MOIDO 500G'
        WHEN 7  THEN 'PAO DE FORMA TRADICIONAL 500G'
        WHEN 8  THEN 'PAPEL HIGIENICO FOLHA DUPLA 12UN'
        WHEN 9  THEN 'DETERGENTE LIQUIDO NEUTRO 500ML'
        WHEN 10 THEN 'PEITO DE FRANGO CONGELADO 1KG'
        WHEN 11 THEN 'MARGARINA CREMOSA 500G'
        ELSE 'MACARRAO ESPAGUETE 500G'
    END AS product_name,

    ROUND(1 + (MOD(n, 5) * 0.5), 2) AS quantity,
    'UN' AS unit,
    ROUND(5.00 + (MOD(n, 50) * 1.5), 2) AS unit_price

FROM gtin_calc;