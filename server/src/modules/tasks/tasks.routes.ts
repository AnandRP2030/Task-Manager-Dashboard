import { createTask, deleteAllTasksByUserId, deleteTask, deleteTaskStep, getAllTasks, getAllTasksWithSteps, toggleATaskStep, updateStatus } from "./tasks.controller.js";
import express from 'express';

const taskRoutes = express.Router();

taskRoutes.post('/', createTask);
taskRoutes.get('/', getAllTasks);
taskRoutes.get('/with-steps', getAllTasksWithSteps);
taskRoutes.patch('/:id/status', updateStatus);
taskRoutes.delete('/delete-all/:userId', deleteAllTasksByUserId);
taskRoutes.delete('/:id', deleteTask);
taskRoutes.delete('/:id/task-step', deleteTaskStep);
taskRoutes.patch('/:taskId/toggleStep/:stepId', toggleATaskStep);

export default taskRoutes;