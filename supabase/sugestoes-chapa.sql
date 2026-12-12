-- Sugestões que já eram públicas no site da Chapa 2 (boca-no-mundo.vercel.app), com as curtidas, em 2026-12-12.
-- Rode uma vez, depois do schema.sql. Rodar de novo não duplica nada.
create temp table _vindas (id text, texto text, campus text, criada timestamptz, curtidas int);
insert into _vindas values
  ('mwku812qep8uy', 'Integrar uma parada do fretado mais próxima a estação de Santo André. É muito desgastante ter que andar da estação até a faculdade para pegar o fretado', 'sa', to_timestamp(1794928731.848), 39),
  ('mwje8hly7qqw1', 'fretado de sao bernardo disponível mais cedo e mais bolsas de extensão para os estudantes em diferentes períodos do ano e não somente no começo do ano', 'sbc', to_timestamp(1794841413.22), 25),
  ('mwjc71ujbnooc', 'Menos chutes nas matérias, principalmente no Noturno, me parece que a UF não se prepara direito pro tamanho da demanda que tem pras matérias do noturno', 'ambos', to_timestamp(1794837986.913), 25),
  ('mwjcqzte0t1kw', 'Maior integração e horários para Fretados usando parceria público privada, pois muitos alunos precisam sair mais cedo das aulas para evitar longas filas ou não chegarem a tempo em suas cidades para pegar um ônibus ou transporte', 'ambos', to_timestamp(1794838917.41), 19),
  ('mwsewug4fy807', 'Que as próximas votações do DCE sejam pelo sigaa e não em papel escrito a mão', 'ambos', to_timestamp(1795386745.203), 15),
  ('mwjdn5k5tyil3', 'Os fretados têm horários muito desregulados e muitas vezes eles atrasam ou nem saem direito. Tem sido pior ainda agora no final do quadri', 'ambos', to_timestamp(1794840417.859), 14),
  ('mwjc8nb2lnfw5', 'Menos cobrança de presença em matéria que o professor só lê slide. Extremamente desgastante ir até a UFABC só pra não reprovar por falta, sendo que a aula nem é proveitosa', 'ambos', to_timestamp(1794838061.381), 13),
  ('mwjnvrzrvgdym', 'menor burocracia para processos como uso de ônibus, criação de projetos de extensão, uso de espaços, etc', 'ambos', to_timestamp(1794857616.312), 12),
  ('mwnrldb478htq', 'Criação e fomento de clubes ou turmas pela universidade para além dos cursos de revisão de física e matemática (ex. a biblioteca enfrenta problemas para incentivar o uso do acervo). Já algumas das principais universidades do mundo criaram clubes de leitura próprios organizados.', 'ambos', to_timestamp(1795105713.908), 10),
  ('mwk0gccneqi79', 'fretados com menos tempo de espera entre eles no horário que acaba a aula a noite em sbc. sempre tem uma fila gigantesca e atrasa muito pra voltar pra casa!', 'sbc', to_timestamp(1794878731.257), 8),
  ('mwlfqyvf0rdbl', 'Mais fretados nos horários de pico… O intervalo entre viagens nos horários de começo e fim de aula deveria ser mais curto', 'ambos', to_timestamp(1794964887.374), 7),
  ('mwwcxbgi987cu', 'Linha de fretado que vá para o sacomã ou que o fretado para sa pare na estação independente do horário', 'ambos', to_timestamp(1795625272.747), 4),
  ('mwwa4lwbhedo0', 'maior investimento nas entidades', 'ambos', to_timestamp(1795620574.018), 2);
insert into public.dce_ideias (id, texto, campus, criada, status)
  select id, texto, campus, criada, 'aprovada' from _vindas on conflict (id) do nothing;
insert into public.dce_curtidas (ideia_id, cliente, conexao)
  select v.id, 'chapa-' || n, 'chapa' from _vindas v, generate_series(1, v.curtidas) n on conflict do nothing;
drop table _vindas;
