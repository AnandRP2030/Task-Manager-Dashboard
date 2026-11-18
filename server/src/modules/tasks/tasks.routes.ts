import { createTask, deleteTask, deleteTaskStep, getAllTasks, getAllTasksWithSteps, updateStatus } from "./tasks.controller.js";
import express from 'express';

const taskRoutes = express.Router();

taskRoutes.post('/', createTask);
taskRoutes.get('/', getAllTasks);
taskRoutes.get('/with-steps', getAllTasksWithSteps);
taskRoutes.patch('/:id/status', updateStatus);
taskRoutes.delete('/:id', deleteTask);
taskRoutes.delete('/:id/task-step', deleteTaskStep);
taskRoutes.patch('/:taskId/step/:stepId', deleteTaskStep);

export default taskRoutes;