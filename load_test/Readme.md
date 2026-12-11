# Load Test

Ferramenta simples de teste de carga HTTP desenvolvida em Node.js, com o objetivo de identificar o limite de concorrência suportado por uma API.

O teste aumenta progressivamente a quantidade de requisições simultâneas até identificar uma falha, permitindo observar o comportamento da API em diferentes níveis de carga.

## Requisitos

- Node.js 20 ou superior.
- Acesso à API que será testada.

Não são necessárias dependências externas. A implementação utiliza recursos nativos do Node.js, como `fetch`, `AbortSignal` e `performance`.

## Execução

Execute o script:

```bash
node index.js
```

Informe o endereço da API quando solicitado:

```text
API Address: https://api.example.com/endpoint/
```

O teste começará automaticamente e continuará até detectar uma falha ou atingir o limite máximo de concorrência configurado.

## Funcionamento

O teste utiliza concorrência assíncrona para simular múltiplas requisições HTTP simultâneas.

O processo funciona da seguinte maneira:

1. Inicia com a concorrência definida em `start`.
2. Cria a quantidade correspondente de workers.
3. Cada worker realiza a quantidade de requisições definida em `requestsPerWorker`.
4. As requisições são executadas simultaneamente utilizando `fetch`.
5. Ao finalizar a etapa, calcula as métricas e apresenta os resultados.
6. Caso nenhuma falha seja identificada, aumenta a concorrência conforme o valor de `step`.
7. Repete o processo até identificar uma falha ou atingir `max`.

### Critérios de falha

Uma etapa é considerada malsucedida quando pelo menos uma requisição apresenta uma das seguintes condições:

- Resposta HTTP com série `400` ou `500`.
- Timeout superior ao limite configurado.
- Falha de conexão ou qualquer outra exceção durante a requisição.

A primeira falha interrompe a execução de novas requisições da etapa e o teste é encerrado.

## Configuração

Todos os parâmetros podem ser modificados diretamente no objeto `CONFIG`, localizado no início do arquivo `index.js`.

```javascript
const CONFIG = {
    start: 50,
    step: 50,
    max: 50000,
    requestsPerWorker: 3,
    timeout: 5000,
};
```

| Parâmetro | Padrão | Descrição |
|---|---:|---|
| `start` | 50 | Quantidade inicial de workers simultâneos. |
| `step` | 50 | Incremento de concorrência entre as etapas. |
| `max` | 50000 | Limite máximo de concorrência. |
| `requestsPerWorker` | 3 | Quantidade de requisições realizadas por cada worker em uma etapa. |
| `timeout` | 5000 | Tempo máximo permitido para cada requisição, em milissegundos. |

### Exemplos de configuração

**Teste gradual:**

```javascript
const CONFIG = {
    start: 50,
    step: 50,
    max: 1000,
    requestsPerWorker: 3,
    timeout: 5000,
};
```

**Teste de alta concorrência:**

```javascript
const CONFIG = {
    start: 10000,
    step: 10000,
    max: 50000,
    requestsPerWorker: 3,
    timeout: 5000,
};
```

**Teste com maior volume de requisições por worker:**

```javascript
const CONFIG = {
    start: 100,
    step: 100,
    max: 5000,
    requestsPerWorker: 10,
    timeout: 5000,
};
```

## Resultados

Ao finalizar cada etapa, o sistema apresenta as seguintes métricas:

| Métrica | Descrição |
|---|---|
| `Concurrency` | Quantidade de workers simultâneos na etapa. |
| `Total` | Quantidade total de requisições concluídas. |
| `Errors` | Quantidade de requisições que apresentaram falha. |
| `Error Rate` | Percentual de requisições com erro em relação ao total. |
| `Avg Latency` | Tempo médio de resposta das requisições, em milissegundos. |

### Exemplo de execução

```text
Concurrency: 900
Total: 497
Errors: 0
Error Rate: 0.00%
Avg Latency: 3802.56 ms
-----
Concurrency: 950
Total: 499
Errors: 0
Error Rate: 0.00%
Avg Latency: 4679.23 ms
-----
Concurrency: 1000
Total: 532
Errors: 1
Error Rate: 0.19%
Avg Latency: 5337.51 ms
-----

FAILURE DETECTED
Max stable concurrency: 950
Break point: 1000
```

### Interpretação

- **Max stable concurrency:** maior nível de concorrência que foi concluído sem erros.
- **Break point:** nível de concorrência em que a primeira falha foi identificada.

O resultado permite identificar a partir de qual nível de concorrência a API começou a apresentar problemas.

## Considerações técnicas

- A implementação utiliza concorrência assíncrona, não threads reais do sistema operacional.
- Cada worker executa suas requisições sequencialmente, enquanto todos os workers trabalham simultaneamente.
- Não existe duração total predefinida para o teste.
- Cada etapa termina quando todos os workers concluem suas requisições ou quando uma falha é identificada.
- O teste utiliza conexões HTTP gerenciadas pelo próprio Node.js.
- O número de requisições concluídas depende do tempo de resposta da API e da quantidade de workers.

## Recomendações

- Comece com valores menores de concorrência para conhecer o comportamento inicial da API.
- Aumente `step` para acelerar a progressão em testes de grande escala.
- Aumente `requestsPerWorker` quando desejar maior volume de requisições em cada etapa.
- Ajuste `timeout` conforme o tempo de resposta esperado pelo serviço.
- Observe a latência média, mesmo quando ainda não existem erros.