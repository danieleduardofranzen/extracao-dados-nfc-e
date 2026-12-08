# Guia de configuração do ambiente

## Requisitos

Antes de começar, certifique-se de que o **Docker esteja instalado e em execução** na máquina.

## Configuração inicial

Execute o arquivo `setup.py` para iniciar o processo de configuração do ambiente.

Para facilitar a instalação e garantir que os serviços sejam configurados na ordem correta, recomenda-se seguir a sequência abaixo:

1. **Configurar o nó mestre:** iniciar o PD (Placement Driver), o TiDB e o Adminer.
2. **Configurar os nós TiKV:** adicionar os nós responsáveis pelo armazenamento dos dados.
3. **Configurar o esquema do banco de dados:** criar as tabelas e estruturas necessárias para a aplicação.
4. **Configurar o balanceador de carga:** preparar o Nginx para distribuir as requisições entre os serviços.
5. **Configurar o backend:** iniciar os serviços responsáveis pela lógica da aplicação.
6. **Configurar o monitoramento:** preparar o serviço responsável por acompanhar o estado dos serviços e contêineres.
7. **Abrir o painel de monitoramento:** acessar a interface para visualizar as informações de monitoramento.
8. **Abrir a plataforma digital:** acessar a interface web da aplicação.
9. **Executar o monitoramento do sistema:** iniciar o acompanhamento dos recursos e do funcionamento dos serviços.

## Observações

- Siga a ordem indicada para evitar problemas de dependência entre os serviços.
- Verifique se os contêineres foram iniciados corretamente antes de avançar para a próxima etapa.
- Configure os endereços IP e as portas conforme a infraestrutura utilizada.
- Certifique-se de que os serviços necessários estejam acessíveis antes de abrir os painéis e iniciar o monitoramento.