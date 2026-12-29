# Pégaso

Análise de marcha do Mangalarga Marchador, com o tríplice apoio encontrado quadro a
quadro. E o **Olimpo**, a ficha de cada animal.

Este repositório contém a página do Pégaso: um site estático, sem framework e sem
build, em português do Brasil.

## Como visualizar

Precisa ser servido por HTTP, porque o JavaScript é carregado como módulo. Na raiz
do projeto:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

Qualquer servidor estático serve.

## Estrutura

```
index.html          marcação e texto das sete seções
css/styles.css      tokens, tipografia e todo o layout
js/app.js           a página: cenas, rolagem, câmera, traços e botões
js/nucleo.js        o cavalo: esqueleto, marcha, corrida, salto, fios e penas
js/atlas.js         a malha do corpo, pelas medidas do molde
js/desenho2d.js     o mesmo desenho em Canvas 2D, para quando não há WebGL
conferencia/        dois testes do ciclo de marcha (rodar com node)
```

Sem dependências instaladas e sem bibliotecas de terceiros. As fontes vêm do Google
Fonts.

## Direção de arte: meia-noite no haras

| token | valor | uso |
| --- | --- | --- |
| `--fundo` | `#0B0D10` | fundo |
| `--cartao` | `#141A22` | cartões e rodapé |
| `--texto` | `#F2EDE4` | texto |
| `--texto-60` | `rgba(242,237,228,.66)` | texto secundário |
| `--ouro` | `#C9A227` | acento |
| `--champanhe` | `#E6C87A` | acento claro |
| `--bronze` | `#8C6A2F` | sombra do ouro |
| `--linha` | `rgba(242,237,228,.14)` | bordas e divisores |

Tipografia: Cormorant Garamond nos títulos, Inter no resto. Sem itálico.

Em tela alta e larga (700 px ou mais de largura, com o cavalo na faixa ao pé da tela), a
letra acompanha a largura: numa tela de 930 px, corpo de 25 px e título de 76 px.

## Seções

1. Abertura: o Marchador de perfil, em traço fino, com os cascos em apoio acesos
2. A passada: o ciclo lido em 24 quadros, com os botões e a pauta dos quatro cascos
3. Como funciona, em três passos
4. O relatório: o que diz e o que não diz
5. A medida do corpo, pela cabeça (cotas do molde)
6. Olimpo: a cena fica presa na tela. O cavalo deixa a marcha, corre, salta, ganha
   asas e sobe através das nuvens até um céu de entardecer, onde o nome «Olimpo»
   aparece. Na saída anoitece, ele pousa e acompanha a ficha de demonstração
7. Fecho, com o único convite da página: o cavalo alado levanta voo, vira raio e
   depois a constelação de Pégaso

## O cavalo

É um só objeto, sempre na tela, construído em tempo de execução: uma malha pelas
medidas de referência da raça (machos campeões nacionais, tese de Santiago, 2013,
Escola de Veterinária da UFMG). O desenho é em traço fino: o contorno do corpo sai da
própria malha, e a crina, a cauda e as penas são fios. Ouro, só no casco em apoio e no
triângulo do tríplice apoio. Na tela, o cavalo tem cerca de um terço da altura.

### A rolagem conduz a passada

Rolar faz o cavalo marchar; parar de rolar o detém no quadro em que está, depois de
um embalo curto. Uma passada pede 20% da altura da janela em rolagem, entre 240 e
320 px. Nada do que foi rolado se perde: em rolagem muito rápida a cadência sobe até
5 passadas por segundo (limite do desenho, não medida) e o resto é pago logo depois
de a rolagem parar. Ele anda
sobre uma única linha de terra, com marcas que passam para trás. Cada casco em apoio
acende e o casco no ar apaga; com três no chão, um triângulo de luz liga os três.
Com os controles da passada à vista, o ciclo desacelera e para num tríplice apoio.

Em tela larga o cavalo fica à direita do texto. Em tela alta ou estreita ele anda numa
faixa ao pé da tela, com 36% da altura, e o texto corre por cima dela.

### Os três atos do Olimpo

A corrida só existe na chegada do Olimpo; antes dela é marcha, sem tempo de suspensão.

1. Na chegada do Olimpo ele sai da medida em marcha e passa à corrida (quatro batidas
   e um tempo de suspensão; é desenho, não medida) enquanto o texto da medida sobe.
   Então a tela fica presa: a cena tem 300% da altura da janela, ou seja, duas janelas
   de rolagem com a tela parada. Nelas ele salta sem parar, ganha asas e sobe até o
   alto da tela; a linha de terra fica onde está, cai para fora da tela e some. O céu
   chega de cima (ver «O céu do Olimpo») e só com ele no lugar o nome aparece.
2. Na saída da cena anoitece. Ele desce até a faixa do chão, recolhe as asas sobre o
   dorso e volta a marchar, antes de a ficha subir até ele. A ficha, o fecho e o resto
   da página seguem no fundo escuro.
3. No fecho o texto fica preso e a passagem é longa (250% da altura da janela): ele
   para, abre as asas e sai do chão; o desenho se desfaz em pontos, os pontos caem num
   raio que toca a linha de terra e do raio saem para o asterismo de Pégaso (o Grande
   Quadrado, o pescoço até Enif e as patas dianteiras), com as mesmas estrelas e
   linhas do site atual. Tudo é função da rolagem: parar de rolar detém a metamorfose.

### O céu do Olimpo

É a única quebra de cor da página, e pertence só à abertura do Olimpo. Um canvas
próprio (`#ceu`), atrás do texto, desenhado num fragment shader, sem imagem nem
biblioteca. A sequência é função da rolagem:

1. o teto de nuvens desce sobre a noite da página;
2. a tela atravessa a nuvem (bruma que passa para baixo);
3. a tela sai por cima dela: os bancos de nuvem caem, um a um, e a linha do horizonte,
   acesa, desce até o lugar, abaixo do texto.

No lugar: do âmbar, junto do horizonte, ao índigo, com fiapos de nuvem alta, as
primeiras estrelas e um mar de nuvens em bancos, os distantes acesos, os próximos à
sombra, com a borda de cima em contraluz. O sol fica atrás do cavalo. Por trás do
texto o céu fica liso. Na saída, o alto escurece primeiro e o horizonte por último.

Sobre o céu o cavalo continua em traço claro. O corpo deixa de ser opaco na cor do
fundo e passa a escurecer o que está atrás dele (50%), para não virar um recorte.
Na tela alta, a faixa do pé sai enquanto a cena está presa (o texto ocupa a metade de
baixo da tela e o cavalo, a de cima) e volta, repetindo o céu, quando a cena se solta.

Contraste medido em capturas, com a cena no lugar, em 930x1555, 768x1024, 390x844,
360x640, 412x589, 1440x900 e 1280x600: texto de 6,2:1 para cima (o parágrafo, no ponto
mais claro do fundo; nome e subtítulo acima de 10:1); o traço do cavalo contra o céu,
mediana entre 6,7:1 e 8,4:1. Em 1440x900, 1,5% da caixa do cavalo fica abaixo de 3:1,
junto do clarão.

Sem WebGL, o céu sai em faixas de cor paradas e o corpo do cavalo fica opaco. Com
movimento reduzido, a sequência aparece em quadros parados, um por posição de rolagem.

### O ciclo de marcha

Quatro tempos, sem suspensão, nunca com menos de dois cascos no solo. Os tempos de
cada apoio são as medianas da marcha picada em Santos et al., «Kinematic Differences
Between Marcha Batida and Marcha Picada in Mangalarga Marchador Horses», *Animals*,
2026, 16(23), 3887, tabela 2 (57 animais, 240 quadros por segundo):

| apoio | % da passada |
| --- | --- |
| tríplice, dois posteriores e um anterior | 14,60 |
| diagonal | 38,40 |
| tríplice, dois anteriores e um posterior | 2,05 |
| lateral | 44,95 |

O artigo mede 35,87% de diagonal e ainda 1,44% com um só posterior no chão; aqui
esse resto foi somado ao diagonal, porque a página não desenha menos de dois apoios.
A ordem dos apoios não vem do artigo: foi deduzida da sequência de pisadas anterior
esquerdo, posterior direito, anterior direito, posterior esquerdo. O avanço do corpo
por passada (118 cm) é limite do desenho, não medida.

Para conferir:

```bash
node conferencia/ciclo.mjs 24 0.12   # cascos no solo em cada um dos 24 quadros
node conferencia/casco.mjs           # o casco em apoio não desliza no chão
```

### Sem movimento

Com `prefers-reduced-motion`, ou sem WebGL, a página mostra o quadro de tríplice
apoio parado; os botões de quadro anterior e próximo continuam funcionando.

## O que é demonstração

A passada é desenho, e a página diz isso. A ficha do Olimpo é de um animal fictício,
com o selo «Ficha de demonstração». O QR code é um desenho de exemplo, sem destino.
