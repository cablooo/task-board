import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { createBoardService } from '../../shared/service';
import { config } from './config';
import type { DB } from './db';
import { errorHandler, idParam, parse } from './http';
import { createStore } from './repository';
import { boardSchema, cardPatchSchema, columnSchema, moveSchema, newCardSchema } from './schemas';

export function createApp(db: DB) {
  const service = createBoardService(createStore(db));
  const app = express();
  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '200kb' }));

  const api = express.Router();

  api.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  /* boards */
  api.get('/boards', (_req, res) => {
    res.json(service.listBoards());
  });
  api.post('/boards', (req, res) => {
    res.status(201).json(service.createBoard(parse(boardSchema, req.body)));
  });
  api.get('/boards/:id', (req, res) => {
    res.json(service.getBoard(idParam(req.params.id)));
  });
  api.patch('/boards/:id', (req, res) => {
    res.json(service.updateBoard(idParam(req.params.id), parse(boardSchema.partial(), req.body)));
  });
  api.delete('/boards/:id', (req, res) => {
    service.deleteBoard(idParam(req.params.id));
    res.status(204).end();
  });

  /* columns */
  api.post('/boards/:id/columns', (req, res) => {
    res.status(201).json(service.addColumn(idParam(req.params.id), parse(columnSchema, req.body)));
  });
  api.patch('/columns/:id', (req, res) => {
    res.json(service.updateColumn(idParam(req.params.id), parse(columnSchema.partial(), req.body)));
  });
  api.post('/columns/:id/move', (req, res) => {
    res.json(service.moveColumn(idParam(req.params.id), parse(moveSchema, req.body).index));
  });
  api.delete('/columns/:id', (req, res) => {
    service.deleteColumn(idParam(req.params.id));
    res.status(204).end();
  });

  /* cards */
  api.post('/columns/:id/cards', (req, res) => {
    res.status(201).json(service.addCard(idParam(req.params.id), parse(newCardSchema, req.body)));
  });
  api.patch('/cards/:id', (req, res) => {
    res.json(service.updateCard(idParam(req.params.id), parse(cardPatchSchema, req.body)));
  });
  api.post('/cards/:id/move', (req, res) => {
    const id = idParam(req.params.id);
    const { columnId, index } = parse(moveSchema, req.body);
    res.json(service.moveCard(id, columnId ?? service.getCardColumn(id), index));
  });
  api.delete('/cards/:id', (req, res) => {
    service.deleteCard(idParam(req.params.id));
    res.status(204).end();
  });

  api.use((_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Unknown API route.' });
  });

  app.use('/api', api);

  if (fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(config.clientDist, 'index.html'));
    });
  }
  app.use(errorHandler);
  return app;
}
