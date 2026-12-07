import { z } from 'zod';
import { type Request, type Response } from 'express';
import { STATUS_CODES, ERROR_CODES } from "../constants/constants.js";
import pool from "../../db/pool.js";

const statusEnum = z.enum(['TODO', 'DOING', 'DONE']).default("TODO");

const taskSchema = z.object({
    title: z.string().min(1, 'Task is required.'),
    description: z.string().optional(),
    estimateMinutes: z.number().optional(),
    taskLink: z.string().optional(),
    status: statusEnum,
    userId: z.int().positive(),
    steps: z.array(z.string()).optional()
});

const updateStatusSchema = z.object({
    newStatus: statusEnum
});

export const createTask = async (req: Request, res: Response) => {
    const payloadData = taskSchema.safeParse(req.body);

    if (!payloadData.success) {
        return res.status(STATUS_CODES.BAD_INPUT).json({
            error: 'Validation Failed',
            issues: payloadData.error.flatten()
        });
    }

    const { title, description, estimateMinutes, taskLink, status, userId, steps } = payloadData.data;

    // 1. check out a single client from the pool
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const taskQuery = `
        INSERT INTO "Task" (title, description, "estimateMinutes", "taskLink", status, "userId")
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *;`;

        const taskResult = await client.query(taskQuery, [
            title,
            description || null,
            estimateMinutes || null,
            taskLink || null,
            status || 'TODO',
            userId
        ]);

        const newTask = taskResult.rows[0];

        if (steps && steps.length > 0) {
            for (let i = 0; i < steps.length; i++) {
                const stepQuery = `
                    INSERT INTO "TaskStep" ("taskId", "stepNumber", content)
                    VALUES ($1, $2, $3);
                `;

                await client.query(stepQuery, [newTask.id, i + 1, steps[i]]);
            }
        }

        await client.query('COMMIT');

        return res.status(STATUS_CODES.SUCCESSFULLY_CREATED).json({
            message: "Task created successfully",
            data: newTask
        });

    } catch (e) {
        await client.query('ROLLBACK');
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: "Failed to create task"
        });
    } finally {
        // CRITICAL: Always release the client back to the pool.
        client.release();
    }
}

export const getAllTasks = async (req: Request, res: Response) => {
    try {
        const q = `SELECT * FROM "Task"`;
        const result = await pool.query(q);
        return res.status(STATUS_CODES.SUCCESS).json({
            data: result.rows,
            message: "All tasks"
        });

    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: "Failed to create task"
        });
    }
}

export const getAllTasksWithSteps = async (req: Request, res: Response) => {
    try {
        const q = `
            SELECT 
                t.*,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', s.id,
                            'stepNumber', s."stepNumber",
                            'content', s.content,
                            'completed', s.completed
                        ) ORDER BY s."stepNumber"
                    ) FILTER (WHERE s.id IS NOT NULL),
                    '[]'
                ) AS steps
            FROM "Task" t
            LEFT JOIN "TaskStep" s ON s."taskId" = t.id
            GROUP BY t.id
            ORDER BY t."createdAt" DESC;
        `;

        const result = await pool.query(q);

        return res.status(STATUS_CODES.SUCCESS).json({
            message: "All tasks with nested steps",
            data: result.rows
        });
    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: "Failed to fetch tasks with steps"
        });
    }
};

export const updateStatus = async (req: Request, res: Response) => {
    try {
        const taskId = Number(req.params.id);

        if (isNaN(taskId) || taskId <= 0) {
            return res.status(400).json({
                message: "Invalid task ID, must be a positivie number."
            });
        }

        const validation = updateStatusSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(STATUS_CODES.BAD_INPUT).json({
                error: "Validation failed",
                issues: validation.error.flatten()
            });
        }

        const { newStatus } = validation.data;

        const q = `UPDATE "Task"
        SET status = $1, "updatedAt" = NOW()
        WHERE id = $2
        RETURNING *;`;

        const updatedRow = await pool.query(q, [newStatus, taskId]);

        const zero = 0;
        if (updatedRow.rowCount === zero || updatedRow.rows.length === zero) {
            return res.status(STATUS_CODES.NOT_FOUND).json({
                message: "Row not found!"
            });
        }

        return res.status(STATUS_CODES.SUCCESS).json({
            data: updatedRow.rows[0],
            message: "Task status changed"
        });

    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: e
        });
    }
}

export const deleteTaskStep = async (req: Request, res: Response) => {
    try {
        const taskStepId = req.params.id;
        if (!taskStepId) {
            return res.status(400).json({
                message: "Task Step id is required"
            });
        }

        const q = `DELETE FROM "TaskStep" 
        WHERE id = $1
        RETURNING *;`;

        const deletedStep = await pool.query(q, [taskStepId]);

        const zeroNum = 0;
        if (deletedStep.rows.length === zeroNum) {
            return res.status(STATUS_CODES.NOT_FOUND).json({
                message: "Task step is not found."
            });
        }

        return res.status(STATUS_CODES.SUCCESS).json({
            message: "Task step is deleted."
        });

    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: e
        });
    }
}

export const deleteTask = async (req: Request, res: Response) => {
    try {
        const taskId = req.params.id;
        if (!taskId) {
            return res.status(400).json({
                message: "Task Step id is required"
            });
        }

        const q = `DELETE FROM "Task" 
        WHERE id = $1
        RETURNING *;`;

        const deletedStep = await pool.query(q, [taskId]);

        const zeroNum = 0;
        if (deletedStep.rows.length === zeroNum) {
            return res.status(STATUS_CODES.NOT_FOUND).json({
                message: "Task is not found."
            });
        }

        return res.status(STATUS_CODES.SUCCESS).json({
            message: "Task is deleted."
        });

    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: e
        });
    }
}

export const deleteAllTasksByUserId = async (req: Request, res: Response) => {
    try {
        const userId = Number(req.params.userId);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "User id is invalid"
            })
        }

        const q = `DELETE FROM "Task" WHERE "userId" = $1;`;

        const result = await pool.query(q, [userId]);
        if (result.rowCount === 0) {
            return res.status(STATUS_CODES.SUCCESS).json({
                message: "Tasks are not available"
            });
        }

        return res.status(STATUS_CODES.SUCCESS).json({
            message: "Tasks are deleted."
        });

    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: "Server error, Failed to delete task."
        });
    }
}

export const toggleATaskStep = async (req: Request, res: Response) => {
    try {
        const taskId = Number(req.params.taskId);
        if (isNaN(taskId) || taskId < 0) {
            return res.status(STATUS_CODES.BAD_INPUT).json({
                message: "Invalid task Id"
            })
        }

        const stepId = Number(req.params.stepId);
        if (isNaN(stepId) || stepId < 0) {
            return res.status(STATUS_CODES.BAD_INPUT).json({
                message: "Invalid step id"
            })
        }

        const complatedStatus = req.body.status;

        if (typeof complatedStatus !== "boolean") {
            return res.status(STATUS_CODES.BAD_INPUT).json({
                message: "Invalid completed status. Must be a true of false."
            });
        }

        const q = `UPDATE "TaskStep"
        SET "completed" = $1, "updatedAt" = NOW()
        WHERE id = $2 AND "taskId" = $3 
        RETURNING *;`;

        const updatedStep = await pool.query(q, [complatedStatus, stepId, taskId]);

        if (updatedStep.rowCount === 0) {
            return res.status(STATUS_CODES.NOT_FOUND).json({
                message: "Step not found"
            });
        }

        return res.status(STATUS_CODES.SUCCESS).json({
            message: "Task step status updated",
            data: updatedStep.rows[0]
        });

    } catch (e) {
        console.error(e);
        return res.status(STATUS_CODES.SERVER_ERROR).json({
            error: e
        })
    }
}