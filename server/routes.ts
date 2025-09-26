import { Router, type Express } from "express";
import { db, schema } from "./db.js";
import { eq, desc, sql, and, gte, gt, lt, lte } from "drizzle-orm";
import type { User } from "../shared/types.js";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import { nanoid } from "nanoid";

export function setupRoutes(app: Express) {
  const router = Router();

  // Health check
  router.get("/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // User routes
  router.get("/api/user", async (req, res) => {
    try {
      if (process.env.AUTH_DISABLED === "true") {
        // Return a default user for development with UUID
        res.json({
          id: "550e8400-e29b-41d4-a716-446655440000", // Fixed UUID for development
          email: "dev@example.com",
          name: "Development User",
          avatar: null
        });
        return;
      }

      // Check authentication
      if (!req.user) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      res.json(req.user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Workspace routes
  router.get("/api/workspaces", async (req, res) => {
    try {
      const workspaces = await db.select().from(schema.workspaces).orderBy(desc(schema.workspaces.createdAt));
      res.json(workspaces);
    } catch (error) {
      console.error("Error fetching workspaces:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces", async (req, res) => {
    try {
      const { name, description } = req.body;
      
      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const workspaces = await db.insert(schema.workspaces).values({
        name,
        description,
        ownerId: userId,
      }).returning();
      const workspace = workspaces[0];

      res.status(201).json(workspace);
    } catch (error) {
      console.error("Error creating workspace:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Page routes
  router.get("/api/workspaces/:workspaceId/pages", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const pagesResult = await db.select()
        .from(schema.pages)
        .where(eq(schema.pages.workspaceId, workspaceId))
        .orderBy(desc(schema.pages.createdAt));
      const pages = Array.isArray(pagesResult) ? pagesResult : [];
      
      res.json(pages);
    } catch (error) {
      console.error("Error fetching pages:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces/:workspaceId/pages", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const { title, icon, parentId } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const result = await db.insert(schema.pages).values({
        title,
        icon,
        workspaceId,
        parentId,
        createdById: userId,
      }).returning();
      const page = Array.isArray(result) ? result[0] : result;

      res.status(201).json(page);
    } catch (error) {
      console.error("Error creating page:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board routes  
  router.get("/api/workspaces/:workspaceId/boards", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const boards = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.workspaceId, workspaceId))
        .orderBy(desc(schema.boards.createdAt));
      
      res.json(boards);
    } catch (error) {
      console.error("Error fetching boards:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces/:workspaceId/boards", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const { title, description } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [board] = await db.insert(schema.boards).values({
        title,
        description,
        workspaceId,
        createdById: userId,
      }).returning();

      res.status(201).json(board);
    } catch (error) {
      console.error("Error creating board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Database routes
  router.get("/api/workspaces/:workspaceId/databases", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const databases = await db.select()
        .from(schema.databases)
        .where(eq(schema.databases.workspaceId, workspaceId))
        .orderBy(desc(schema.databases.createdAt));
      
      res.json(databases);
    } catch (error) {
      console.error("Error fetching databases:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/workspaces/:workspaceId/databases", async (req, res) => {
    try {
      const { workspaceId } = req.params;
      const { name, description, schema: dbSchema } = req.body;

      if (!name) {
        return res.status(400).json({ error: "Name is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [database] = await db.insert(schema.databases).values({
        name,
        description,
        schema: dbSchema,
        workspaceId,
        createdById: userId,
      }).returning();

      res.status(201).json(database);
    } catch (error) {
      console.error("Error creating database:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual page routes
  router.get("/api/pages/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [page] = await db.select()
        .from(schema.pages)
        .where(eq(schema.pages.id, id));
      
      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }
      
      res.json(page);
    } catch (error) {
      console.error("Error fetching page:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.put("/api/pages/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, icon, cover } = req.body;

      const [page] = await db.update(schema.pages)
        .set({ 
          title, 
          icon, 
          updatedAt: new Date()
        })
        .where(eq(schema.pages.id, id))
        .returning();

      if (!page) {
        return res.status(404).json({ error: "Page not found" });
      }

      res.json(page);
    } catch (error) {
      console.error("Error updating page:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Page blocks routes
  router.get("/api/pages/:id/blocks", async (req, res) => {
    try {
      const { id } = req.params;
      const blocks = await db.select()
        .from(schema.blocks)
        .where(eq(schema.blocks.pageId, id))
        .orderBy(schema.blocks.position);
      
      res.json(blocks);
    } catch (error) {
      console.error("Error fetching blocks:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/pages/:id/blocks", async (req, res) => {
    try {
      const { id } = req.params;
      const { type, content, position, parentId } = req.body;

      if (!type) {
        return res.status(400).json({ error: "Type is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const block = await db.transaction(async (tx) => {
        // Get the next position if not specified
        let insertPosition = position;
        if (insertPosition === undefined) {
          const lastBlock = await tx.select()
            .from(schema.blocks)
            .where(eq(schema.blocks.pageId, id))
            .orderBy(desc(schema.blocks.position))
            .limit(1);
          insertPosition = lastBlock.length > 0 ? lastBlock[0].position + 1 : 0;
        }

        // Shift existing blocks at the insertion position
        await tx.update(schema.blocks)
          .set({ 
            position: sql`${schema.blocks.position} + 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.blocks.pageId, id),
              gte(schema.blocks.position, insertPosition)
            )
          );

        // Insert the new block
        const [newBlock] = await tx.insert(schema.blocks).values({
          type,
          content,
          pageId: id,
          parentId,
          position: insertPosition,
          createdById: userId,
        }).returning();

        return newBlock;
      });

      res.status(201).json(block);
    } catch (error) {
      console.error("Error creating block:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.put("/api/blocks/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { type, content, position } = req.body;

      const block = await db.transaction(async (tx) => {
        // Get current block info
        const [currentBlock] = await tx.select()
          .from(schema.blocks)
          .where(eq(schema.blocks.id, id));

        if (!currentBlock) {
          throw new Error("Block not found");
        }

        // If position is changing, handle reordering
        if (position !== undefined && position !== currentBlock.position) {
          const oldPosition = currentBlock.position;
          const newPosition = position;

          if (newPosition > oldPosition) {
            // Moving down: shift blocks between old and new position up
            await tx.update(schema.blocks)
              .set({ 
                position: sql`${schema.blocks.position} - 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.blocks.pageId, currentBlock.pageId),
                  gt(schema.blocks.position, oldPosition),
                  lte(schema.blocks.position, newPosition)
                )
              );
          } else {
            // Moving up: shift blocks between new and old position down
            await tx.update(schema.blocks)
              .set({ 
                position: sql`${schema.blocks.position} + 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.blocks.pageId, currentBlock.pageId),
                  gte(schema.blocks.position, newPosition),
                  lt(schema.blocks.position, oldPosition)
                )
              );
          }
        }

        // Update the block
        const [updatedBlock] = await tx.update(schema.blocks)
          .set({
            type: type || currentBlock.type,
            content: content || currentBlock.content,
            position: position !== undefined ? position : currentBlock.position,
            updatedAt: new Date(),
          })
          .where(eq(schema.blocks.id, id))
          .returning();

        return updatedBlock;
      });

      if (!block) {
        return res.status(404).json({ error: "Block not found" });
      }

      res.json(block);
    } catch (error) {
      console.error("Error updating block:", error);
      if (error.message === "Block not found") {
        return res.status(404).json({ error: "Block not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.delete("/api/blocks/:id", async (req, res) => {
    try {
      const { id } = req.params;

      await db.transaction(async (tx) => {
        // Get block info before deletion
        const [blockToDelete] = await tx.select()
          .from(schema.blocks)
          .where(eq(schema.blocks.id, id));

        if (!blockToDelete) {
          throw new Error("Block not found");
        }

        // Delete the block
        await tx.delete(schema.blocks)
          .where(eq(schema.blocks.id, id));

        // Shift remaining blocks down
        await tx.update(schema.blocks)
          .set({ 
            position: sql`${schema.blocks.position} - 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.blocks.pageId, blockToDelete.pageId),
              gt(schema.blocks.position, blockToDelete.position)
            )
          );
      });

      res.json({ message: "Block deleted successfully" });
    } catch (error) {
      console.error("Error deleting block:", error);
      if (error.message === "Block not found") {
        return res.status(404).json({ error: "Block not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual board routes
  router.get("/api/boards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, id));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }
      
      res.json(board);
    } catch (error) {
      console.error("Error fetching board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT/PATCH /api/boards/:id - Update board
  router.put("/api/boards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, description, closed } = req.body;

      const updateData: any = { updatedAt: new Date() };
      if (title !== undefined) updateData.title = title;
      if (description !== undefined) updateData.description = description;
      // Note: closed functionality will be handled by the close endpoint

      const [board] = await db.update(schema.boards)
        .set(updateData)
        .where(eq(schema.boards.id, id))
        .returning();

      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Log activity
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (userId) {
        await db.insert(schema.activities).values({
          type: "updateBoard",
          description: `Updated board: ${board.title}`,
          entityType: "board",
          entityId: board.id,
          workspaceId: board.workspaceId,
          userId,
          metadata: { changes: updateData }
        });
      }

      res.json(board);
    } catch (error) {
      console.error("Error updating board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.patch("/api/boards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, description } = req.body;

      const updateData: any = { updatedAt: new Date() };
      if (title !== undefined) updateData.title = title;
      if (description !== undefined) updateData.description = description;

      const [board] = await db.update(schema.boards)
        .set(updateData)
        .where(eq(schema.boards.id, id))
        .returning();

      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Log activity
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (userId) {
        await db.insert(schema.activities).values({
          type: "updateBoard",
          description: `Updated board: ${board.title}`,
          entityType: "board",
          entityId: board.id,
          workspaceId: board.workspaceId,
          userId,
          metadata: { changes: updateData }
        });
      }

      res.json(board);
    } catch (error) {
      console.error("Error updating board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/boards/:id - Delete board
  router.delete("/api/boards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await db.transaction(async (tx) => {
        // Get board info before deletion
        const [board] = await tx.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, id));

        if (!board) {
          throw new Error("Board not found");
        }

        // Get all lists in this board
        const lists = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.boardId, id));

        // Get all cards in these lists
        const listIds = lists.map(list => list.id);
        if (listIds.length > 0) {
          const cards = await tx.select()
            .from(schema.cards)
            .where(sql`${schema.cards.listId} = ANY(${listIds})`); 

          const cardIds = cards.map(card => card.id);
          if (cardIds.length > 0) {
            // Delete card-related data
            await tx.delete(schema.cardLabels).where(sql`${schema.cardLabels.cardId} = ANY(${cardIds})`);
            await tx.delete(schema.cardMembers).where(sql`${schema.cardMembers.cardId} = ANY(${cardIds})`);
            await tx.delete(schema.cardCustomFieldValues).where(sql`${schema.cardCustomFieldValues.cardId} = ANY(${cardIds})`);
            
            // Delete checklists and their items
            const checklists = await tx.select()
              .from(schema.checklists)
              .where(sql`${schema.checklists.cardId} = ANY(${cardIds})`);
            const checklistIds = checklists.map(cl => cl.id);
            if (checklistIds.length > 0) {
              await tx.delete(schema.checklistItems).where(sql`${schema.checklistItems.checklistId} = ANY(${checklistIds})`);
              await tx.delete(schema.checklists).where(sql`${schema.checklists.cardId} = ANY(${cardIds})`);
            }
            
            // Delete comments and attachments
            await tx.delete(schema.comments).where(and(
              eq(schema.comments.entityType, "card"),
              sql`${schema.comments.entityId} = ANY(${cardIds})`
            ));
            await tx.delete(schema.attachments).where(and(
              eq(schema.attachments.entityType, "card"),
              sql`${schema.attachments.entityId} = ANY(${cardIds})`
            ));
            
            // Delete cards
            await tx.delete(schema.cards).where(sql`${schema.cards.listId} = ANY(${listIds})`);
          }

          // Delete lists
          await tx.delete(schema.boardLists).where(eq(schema.boardLists.boardId, id));
        }

        // Delete board-related data
        await tx.delete(schema.labels).where(eq(schema.labels.boardId, id));
        await tx.delete(schema.customFields).where(eq(schema.customFields.boardId, id));
        await tx.delete(schema.activities).where(and(
          eq(schema.activities.entityType, "board"),
          eq(schema.activities.entityId, id)
        ));

        // Finally delete the board
        await tx.delete(schema.boards).where(eq(schema.boards.id, id));

        // Log deletion activity in workspace
        await tx.insert(schema.activities).values({
          type: "deleteBoard",
          description: `Deleted board: ${board.title}`,
          entityType: "workspace",
          entityId: board.workspaceId,
          workspaceId: board.workspaceId,
          userId,
          metadata: { deletedBoard: { id: board.id, title: board.title } }
        });
      });

      res.json({ message: "Board deleted successfully" });
    } catch (error) {
      console.error("Error deleting board:", error);
      if (error.message === "Board not found") {
        return res.status(404).json({ error: "Board not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:id/close - Archive/close board
  router.post("/api/boards/:id/close", async (req, res) => {
    try {
      const { id } = req.params;
      const { closed } = req.body; // true to close, false to reopen
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // For now, we'll track this in activities since boards table doesn't have closed field
      // In a full implementation, you might want to add a 'closed' or 'archivedAt' field to boards table
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, id));

      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Log the close/reopen activity
      await db.insert(schema.activities).values({
        type: closed ? "closeBoard" : "reopenBoard",
        description: `${closed ? 'Closed' : 'Reopened'} board: ${board.title}`,
        entityType: "board",
        entityId: board.id,
        workspaceId: board.workspaceId,
        userId,
        metadata: { closed }
      });

      res.json({ message: `Board ${closed ? 'closed' : 'reopened'} successfully`, closed });
    } catch (error) {
      console.error("Error closing/reopening board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:id/copy - Copy board
  router.post("/api/boards/:id/copy", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, workspaceId } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const copiedBoard = await db.transaction(async (tx) => {
        // Get original board
        const [originalBoard] = await tx.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, id));

        if (!originalBoard) {
          throw new Error("Board not found");
        }

        // Create new board
        const [newBoard] = await tx.insert(schema.boards).values({
          title: title || `${originalBoard.title} (Copy)`,
          description: originalBoard.description,
          workspaceId: workspaceId || originalBoard.workspaceId,
          createdById: userId,
        }).returning();

        // Copy labels
        const originalLabels = await tx.select()
          .from(schema.labels)
          .where(eq(schema.labels.boardId, id));
        
        const labelMapping = new Map();
        for (const label of originalLabels) {
          const [newLabel] = await tx.insert(schema.labels).values({
            boardId: newBoard.id,
            name: label.name,
            color: label.color,
            position: label.position,
          }).returning();
          labelMapping.set(label.id, newLabel.id);
        }

        // Copy lists
        const originalLists = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.boardId, id))
          .orderBy(schema.boardLists.position);

        for (const list of originalLists) {
          const [newList] = await tx.insert(schema.boardLists).values({
            title: list.title,
            boardId: newBoard.id,
            position: list.position,
            color: list.color,
          }).returning();

          // Copy cards from this list
          const originalCards = await tx.select()
            .from(schema.cards)
            .where(eq(schema.cards.listId, list.id))
            .orderBy(schema.cards.position);

          for (const card of originalCards) {
            const [newCard] = await tx.insert(schema.cards).values({
              title: card.title,
              description: card.description,
              listId: newList.id,
              position: card.position,
              labels: card.labels,
              coverColor: card.coverColor,
              dueDate: card.dueDate,
              startDate: card.startDate,
              createdById: userId,
            }).returning();

            // Copy card labels
            const cardLabels = await tx.select()
              .from(schema.cardLabels)
              .where(eq(schema.cardLabels.cardId, card.id));
            
            for (const cardLabel of cardLabels) {
              const newLabelId = labelMapping.get(cardLabel.labelId);
              if (newLabelId) {
                await tx.insert(schema.cardLabels).values({
                  cardId: newCard.id,
                  labelId: newLabelId,
                });
              }
            }

            // Copy checklists
            const checklists = await tx.select()
              .from(schema.checklists)
              .where(eq(schema.checklists.cardId, card.id))
              .orderBy(schema.checklists.position);

            for (const checklist of checklists) {
              const [newChecklist] = await tx.insert(schema.checklists).values({
                cardId: newCard.id,
                title: checklist.title,
                position: checklist.position,
              }).returning();

              // Copy checklist items
              const items = await tx.select()
                .from(schema.checklistItems)
                .where(eq(schema.checklistItems.checklistId, checklist.id))
                .orderBy(schema.checklistItems.position);

              for (const item of items) {
                await tx.insert(schema.checklistItems).values({
                  checklistId: newChecklist.id,
                  title: item.title,
                  completed: false, // Reset completion status
                  position: item.position,
                });
              }
            }
          }
        }

        return newBoard;
      });

      // Log activity
      await db.insert(schema.activities).values({
        type: "copyBoard",
        description: `Copied board: ${copiedBoard.title}`,
        entityType: "board",
        entityId: copiedBoard.id,
        workspaceId: copiedBoard.workspaceId,
        userId,
        metadata: { originalBoardId: id, newBoardId: copiedBoard.id }
      });

      res.status(201).json(copiedBoard);
    } catch (error) {
      console.error("Error copying board:", error);
      if (error.message === "Board not found") {
        return res.status(404).json({ error: "Board not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:id/background - Set board background
  router.post("/api/boards/:id/background", async (req, res) => {
    try {
      const { id } = req.params;
      const { background, color } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, id));

      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Store background preferences in activities as metadata
      // In a full implementation, you might want to add preferences field to boards table
      await db.insert(schema.activities).values({
        type: "setBoardBackground",
        description: `Changed board background: ${board.title}`,
        entityType: "board",
        entityId: board.id,
        workspaceId: board.workspaceId,
        userId,
        metadata: { background, color }
      });

      res.json({ message: "Board background updated successfully", background, color });
    } catch (error) {
      console.error("Error setting board background:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:id/permissions - Configure board permissions
  router.post("/api/boards/:id/permissions", async (req, res) => {
    try {
      const { id } = req.params;
      const { permissionLevel, voting, comments, invitations, selfJoin, cardCovers } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Validate permission level
      const validPermissions = ["private", "org", "public"];
      if (permissionLevel && !validPermissions.includes(permissionLevel)) {
        return res.status(400).json({ error: "Invalid permission level" });
      }

      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, id));

      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Store permissions in activities as metadata
      // In a full implementation, you might want to add permissions field to boards table
      const permissions = {
        permissionLevel,
        voting,
        comments,
        invitations,
        selfJoin,
        cardCovers
      };

      await db.insert(schema.activities).values({
        type: "setBoardPermissions",
        description: `Updated board permissions: ${board.title}`,
        entityType: "board",
        entityId: board.id,
        workspaceId: board.workspaceId,
        userId,
        metadata: { permissions }
      });

      res.json({ message: "Board permissions updated successfully", permissions });
    } catch (error) {
      console.error("Error setting board permissions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.get("/api/boards/:id/lists", async (req, res) => {
    try {
      const { id } = req.params;
      const lists = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.boardId, id))
        .orderBy(schema.boardLists.position);
      
      res.json(lists);
    } catch (error) {
      console.error("Error fetching board lists:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.get("/api/boards/:id/cards", async (req, res) => {
    try {
      const { id } = req.params;
      const cards = await db.select()
        .from(schema.cards)
        .innerJoin(schema.boardLists, eq(schema.cards.listId, schema.boardLists.id))
        .where(eq(schema.boardLists.boardId, id))
        .orderBy(schema.cards.position);
      
      res.json(cards.map(row => row.cards));
    } catch (error) {
      console.error("Error fetching board cards:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board lists routes
  router.post("/api/board-lists", async (req, res) => {
    try {
      const { title, position, boardId } = req.body;

      if (!title || !boardId) {
        return res.status(400).json({ error: "Title and boardId are required" });
      }

      const [list] = await db.insert(schema.boardLists).values({
        title,
        position: position || 0,
        boardId,
      }).returning();

      res.status(201).json(list);
    } catch (error) {
      console.error("Error creating board list:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/lists/:id - Update list
  router.put("/api/lists/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, position } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const updateData: any = { updatedAt: new Date() };
      if (title !== undefined) updateData.title = title;
      
      let list;
      if (position !== undefined) {
        // Handle position change with transaction
        list = await db.transaction(async (tx) => {
          // Get current list info
          const [currentList] = await tx.select()
            .from(schema.boardLists)
            .where(eq(schema.boardLists.id, id));

          if (!currentList) {
            throw new Error("List not found");
          }

          // If position is changing, handle reordering
          if (position !== currentList.position) {
            const oldPosition = currentList.position;
            const newPosition = position;

            if (newPosition > oldPosition) {
              // Moving down: shift lists between old and new position up
              await tx.update(schema.boardLists)
                .set({ 
                  position: sql`${schema.boardLists.position} - 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.boardLists.boardId, currentList.boardId),
                    gt(schema.boardLists.position, oldPosition),
                    lte(schema.boardLists.position, newPosition)
                  )
                );
            } else {
              // Moving up: shift lists between new and old position down
              await tx.update(schema.boardLists)
                .set({ 
                  position: sql`${schema.boardLists.position} + 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.boardLists.boardId, currentList.boardId),
                    gte(schema.boardLists.position, newPosition),
                    lt(schema.boardLists.position, oldPosition)
                  )
                );
            }
          }

          updateData.position = position;
          
          // Update the list
          const [updatedList] = await tx.update(schema.boardLists)
            .set(updateData)
            .where(eq(schema.boardLists.id, id))
            .returning();

          return updatedList;
        });
      } else {
        // Simple update without position change
        const [updatedList] = await db.update(schema.boardLists)
          .set(updateData)
          .where(eq(schema.boardLists.id, id))
          .returning();
        list = updatedList;
      }

      if (!list) {
        return res.status(404).json({ error: "List not found" });
      }

      // Get board info for activity logging
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, list.boardId));

      if (board) {
        await db.insert(schema.activities).values({
          type: "updateList",
          description: `Updated list: ${list.title}`,
          entityType: "list",
          entityId: list.id,
          workspaceId: board.workspaceId,
          userId,
          metadata: { changes: updateData }
        });
      }

      res.json(list);
    } catch (error) {
      console.error("Error updating list:", error);
      if (error.message === "List not found") {
        return res.status(404).json({ error: "List not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/lists/:id - Delete list
  router.delete("/api/lists/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await db.transaction(async (tx) => {
        // Get list info before deletion
        const [listToDelete] = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.id, id));

        if (!listToDelete) {
          throw new Error("List not found");
        }

        // Get all cards in this list
        const cards = await tx.select()
          .from(schema.cards)
          .where(eq(schema.cards.listId, id));

        const cardIds = cards.map(card => card.id);
        if (cardIds.length > 0) {
          // Delete card-related data
          await tx.delete(schema.cardLabels).where(sql`${schema.cardLabels.cardId} = ANY(${cardIds})`);
          await tx.delete(schema.cardMembers).where(sql`${schema.cardMembers.cardId} = ANY(${cardIds})`);
          await tx.delete(schema.cardCustomFieldValues).where(sql`${schema.cardCustomFieldValues.cardId} = ANY(${cardIds})`);
          
          // Delete checklists and their items
          const checklists = await tx.select()
            .from(schema.checklists)
            .where(sql`${schema.checklists.cardId} = ANY(${cardIds})`);
          const checklistIds = checklists.map(cl => cl.id);
          if (checklistIds.length > 0) {
            await tx.delete(schema.checklistItems).where(sql`${schema.checklistItems.checklistId} = ANY(${checklistIds})`);
            await tx.delete(schema.checklists).where(sql`${schema.checklists.cardId} = ANY(${cardIds})`);
          }
          
          // Delete comments and attachments
          await tx.delete(schema.comments).where(and(
            eq(schema.comments.entityType, "card"),
            sql`${schema.comments.entityId} = ANY(${cardIds})`
          ));
          await tx.delete(schema.attachments).where(and(
            eq(schema.attachments.entityType, "card"),
            sql`${schema.attachments.entityId} = ANY(${cardIds})`
          ));
          
          // Delete cards
          await tx.delete(schema.cards).where(eq(schema.cards.listId, id));
        }

        // Delete the list
        await tx.delete(schema.boardLists).where(eq(schema.boardLists.id, id));

        // Reorder remaining lists
        await tx.update(schema.boardLists)
          .set({ 
            position: sql`${schema.boardLists.position} - 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.boardLists.boardId, listToDelete.boardId),
              gt(schema.boardLists.position, listToDelete.position)
            )
          );

        // Get board info for activity logging
        const [board] = await tx.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, listToDelete.boardId));

        if (board) {
          await tx.insert(schema.activities).values({
            type: "deleteList",
            description: `Deleted list: ${listToDelete.title}`,
            entityType: "board",
            entityId: listToDelete.boardId,
            workspaceId: board.workspaceId,
            userId,
            metadata: { deletedList: { id: listToDelete.id, title: listToDelete.title } }
          });
        }
      });

      res.json({ message: "List deleted successfully" });
    } catch (error) {
      console.error("Error deleting list:", error);
      if (error.message === "List not found") {
        return res.status(404).json({ error: "List not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/lists/:id/archive - Archive list
  router.post("/api/lists/:id/archive", async (req, res) => {
    try {
      const { id } = req.params;
      const { archived } = req.body; // true to archive, false to unarchive
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [list] = await db.update(schema.boardLists)
        .set({ 
          archivedAt: archived ? new Date() : null,
          updatedAt: new Date()
        })
        .where(eq(schema.boardLists.id, id))
        .returning();

      if (!list) {
        return res.status(404).json({ error: "List not found" });
      }

      // Get board info for activity logging
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, list.boardId));

      if (board) {
        await db.insert(schema.activities).values({
          type: archived ? "archiveList" : "unarchiveList",
          description: `${archived ? 'Archived' : 'Unarchived'} list: ${list.title}`,
          entityType: "list",
          entityId: list.id,
          workspaceId: board.workspaceId,
          userId,
          metadata: { archived }
        });
      }

      res.json({ message: `List ${archived ? 'archived' : 'unarchived'} successfully`, list });
    } catch (error) {
      console.error("Error archiving/unarchiving list:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/lists/:id/copy - Copy list
  router.post("/api/lists/:id/copy", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, position, boardId } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const copiedList = await db.transaction(async (tx) => {
        // Get original list
        const [originalList] = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.id, id));

        if (!originalList) {
          throw new Error("List not found");
        }

        // Create new list
        const [newList] = await tx.insert(schema.boardLists).values({
          title: title || `${originalList.title} (Copy)`,
          boardId: boardId || originalList.boardId,
          position: position !== undefined ? position : originalList.position + 1,
          color: originalList.color,
        }).returning();

        // Copy all cards from original list
        const originalCards = await tx.select()
          .from(schema.cards)
          .where(eq(schema.cards.listId, id))
          .orderBy(schema.cards.position);

        for (const originalCard of originalCards) {
          const [newCard] = await tx.insert(schema.cards).values({
            title: originalCard.title,
            description: originalCard.description,
            listId: newList.id,
            position: originalCard.position,
            labels: originalCard.labels,
            coverColor: originalCard.coverColor,
            dueDate: originalCard.dueDate,
            startDate: originalCard.startDate,
            createdById: userId,
          }).returning();

          // Copy card labels
          const cardLabels = await tx.select()
            .from(schema.cardLabels)
            .where(eq(schema.cardLabels.cardId, originalCard.id));
          
          for (const cardLabel of cardLabels) {
            await tx.insert(schema.cardLabels).values({
              cardId: newCard.id,
              labelId: cardLabel.labelId,
            });
          }

          // Copy checklists
          const checklists = await tx.select()
            .from(schema.checklists)
            .where(eq(schema.checklists.cardId, originalCard.id))
            .orderBy(schema.checklists.position);

          for (const checklist of checklists) {
            const [newChecklist] = await tx.insert(schema.checklists).values({
              cardId: newCard.id,
              title: checklist.title,
              position: checklist.position,
            }).returning();

            // Copy checklist items
            const items = await tx.select()
              .from(schema.checklistItems)
              .where(eq(schema.checklistItems.checklistId, checklist.id))
              .orderBy(schema.checklistItems.position);

            for (const item of items) {
              await tx.insert(schema.checklistItems).values({
                checklistId: newChecklist.id,
                title: item.title,
                completed: false, // Reset completion status
                position: item.position,
              });
            }
          }
        }

        return newList;
      });

      // Get board info for activity logging
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, copiedList.boardId));

      if (board) {
        await db.insert(schema.activities).values({
          type: "copyList",
          description: `Copied list: ${copiedList.title}`,
          entityType: "list",
          entityId: copiedList.id,
          workspaceId: board.workspaceId,
          userId,
          metadata: { originalListId: id, newListId: copiedList.id }
        });
      }

      res.status(201).json(copiedList);
    } catch (error) {
      console.error("Error copying list:", error);
      if (error.message === "List not found") {
        return res.status(404).json({ error: "List not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/lists/:id/position - Move list position
  router.put("/api/lists/:id/position", async (req, res) => {
    try {
      const { id } = req.params;
      const { position, boardId } = req.body; // boardId for moving to different board
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (position === undefined) {
        return res.status(400).json({ error: "Position is required" });
      }

      const list = await db.transaction(async (tx) => {
        // Get current list info
        const [currentList] = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.id, id));

        if (!currentList) {
          throw new Error("List not found");
        }

        const targetBoardId = boardId || currentList.boardId;
        const isMovingToNewBoard = boardId && boardId !== currentList.boardId;

        if (isMovingToNewBoard) {
          // Moving to a different board
          // First, close the gap in the original board
          await tx.update(schema.boardLists)
            .set({ 
              position: sql`${schema.boardLists.position} - 1`,
              updatedAt: new Date()
            })
            .where(
              and(
                eq(schema.boardLists.boardId, currentList.boardId),
                gt(schema.boardLists.position, currentList.position)
              )
            );

          // Make space in the target board
          await tx.update(schema.boardLists)
            .set({ 
              position: sql`${schema.boardLists.position} + 1`,
              updatedAt: new Date()
            })
            .where(
              and(
                eq(schema.boardLists.boardId, targetBoardId),
                gte(schema.boardLists.position, position)
              )
            );

          // Update the list with new board and position
          const [updatedList] = await tx.update(schema.boardLists)
            .set({
              boardId: targetBoardId,
              position,
              updatedAt: new Date()
            })
            .where(eq(schema.boardLists.id, id))
            .returning();

          return updatedList;
        } else {
          // Moving within the same board
          if (position !== currentList.position) {
            const oldPosition = currentList.position;
            const newPosition = position;

            if (newPosition > oldPosition) {
              // Moving down: shift lists between old and new position up
              await tx.update(schema.boardLists)
                .set({ 
                  position: sql`${schema.boardLists.position} - 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.boardLists.boardId, currentList.boardId),
                    gt(schema.boardLists.position, oldPosition),
                    lte(schema.boardLists.position, newPosition)
                  )
                );
            } else {
              // Moving up: shift lists between new and old position down
              await tx.update(schema.boardLists)
                .set({ 
                  position: sql`${schema.boardLists.position} + 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.boardLists.boardId, currentList.boardId),
                    gte(schema.boardLists.position, newPosition),
                    lt(schema.boardLists.position, oldPosition)
                  )
                );
            }
          }

          // Update the list position
          const [updatedList] = await tx.update(schema.boardLists)
            .set({
              position,
              updatedAt: new Date()
            })
            .where(eq(schema.boardLists.id, id))
            .returning();

          return updatedList;
        }
      });

      // Get board info for activity logging
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, list.boardId));

      if (board) {
        await db.insert(schema.activities).values({
          type: "moveList",
          description: `Moved list: ${list.title}`,
          entityType: "list",
          entityId: list.id,
          workspaceId: board.workspaceId,
          userId,
          metadata: { newPosition: position, newBoardId: boardId }
        });
      }

      res.json(list);
    } catch (error) {
      console.error("Error moving list:", error);
      if (error.message === "List not found") {
        return res.status(404).json({ error: "List not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board cards routes
  router.post("/api/board-cards", async (req, res) => {
    try {
      const { title, description, position, listId, assigneeId, dueDate, labels } = req.body;

      if (!title || !listId) {
        return res.status(400).json({ error: "Title and listId are required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [card] = await db.insert(schema.cards).values({
        title,
        description,
        position: position || 0,
        listId,
        assigneeId,
        dueDate: dueDate ? new Date(dueDate) : null,
        labels,
        createdById: userId,
      }).returning();

      res.status(201).json(card);
    } catch (error) {
      console.error("Error creating board card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual card routes
  // GET /api/cards/:id - Get single card
  router.get("/api/cards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, id));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }
      
      res.json(card);
    } catch (error) {
      console.error("Error fetching card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/cards/:id - Update card
  router.put("/api/cards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, description, dueDate, startDate, assigneeId, labels, coverColor, position, listId } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const updateData: any = { updatedAt: new Date() };
      if (title !== undefined) updateData.title = title;
      if (description !== undefined) updateData.description = description;
      if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;
      if (startDate !== undefined) updateData.startDate = startDate ? new Date(startDate) : null;
      if (assigneeId !== undefined) updateData.assigneeId = assigneeId;
      if (labels !== undefined) updateData.labels = labels;
      if (coverColor !== undefined) updateData.coverColor = coverColor;

      let card;
      if ((position !== undefined && listId !== undefined) || position !== undefined) {
        // Handle position/list change with transaction
        card = await db.transaction(async (tx) => {
          // Get current card info
          const [currentCard] = await tx.select()
            .from(schema.cards)
            .where(eq(schema.cards.id, id));

          if (!currentCard) {
            throw new Error("Card not found");
          }

          const targetListId = listId || currentCard.listId;
          const isMovingToNewList = listId && listId !== currentCard.listId;

          if (isMovingToNewList) {
            // Moving to a different list
            // First, close the gap in the original list
            await tx.update(schema.cards)
              .set({ 
                position: sql`${schema.cards.position} - 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.cards.listId, currentCard.listId),
                  gt(schema.cards.position, currentCard.position)
                )
              );

            // Make space in the target list
            const targetPosition = position !== undefined ? position : 0;
            await tx.update(schema.cards)
              .set({ 
                position: sql`${schema.cards.position} + 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.cards.listId, targetListId),
                  gte(schema.cards.position, targetPosition)
                )
              );

            updateData.listId = targetListId;
            updateData.position = targetPosition;
          } else if (position !== undefined && position !== currentCard.position) {
            // Moving within the same list
            const oldPosition = currentCard.position;
            const newPosition = position;

            if (newPosition > oldPosition) {
              // Moving down: shift cards between old and new position up
              await tx.update(schema.cards)
                .set({ 
                  position: sql`${schema.cards.position} - 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.cards.listId, currentCard.listId),
                    gt(schema.cards.position, oldPosition),
                    lte(schema.cards.position, newPosition)
                  )
                );
            } else {
              // Moving up: shift cards between new and old position down
              await tx.update(schema.cards)
                .set({ 
                  position: sql`${schema.cards.position} + 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.cards.listId, currentCard.listId),
                    gte(schema.cards.position, newPosition),
                    lt(schema.cards.position, oldPosition)
                  )
                );
            }
            updateData.position = position;
          }

          // Update the card
          const [updatedCard] = await tx.update(schema.cards)
            .set(updateData)
            .where(eq(schema.cards.id, id))
            .returning();

          return updatedCard;
        });
      } else {
        // Simple update without position/list change
        const [updatedCard] = await db.update(schema.cards)
          .set(updateData)
          .where(eq(schema.cards.id, id))
          .returning();
        card = updatedCard;
      }

      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "updateCard",
            description: `Updated card: ${card.title}`,
            entityType: "card",
            entityId: card.id,
            workspaceId: board.workspaceId,
            userId,
            metadata: { changes: updateData }
          });
        }
      }

      res.json(card);
    } catch (error) {
      console.error("Error updating card:", error);
      if (error.message === "Card not found") {
        return res.status(404).json({ error: "Card not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/cards/:id - Delete card
  router.delete("/api/cards/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await db.transaction(async (tx) => {
        // Get card info before deletion
        const [cardToDelete] = await tx.select()
          .from(schema.cards)
          .where(eq(schema.cards.id, id));

        if (!cardToDelete) {
          throw new Error("Card not found");
        }

        // Delete card-related data
        await tx.delete(schema.cardLabels).where(eq(schema.cardLabels.cardId, id));
        await tx.delete(schema.cardMembers).where(eq(schema.cardMembers.cardId, id));
        await tx.delete(schema.cardCustomFieldValues).where(eq(schema.cardCustomFieldValues.cardId, id));
        
        // Delete checklists and their items
        const checklists = await tx.select()
          .from(schema.checklists)
          .where(eq(schema.checklists.cardId, id));
        const checklistIds = checklists.map(cl => cl.id);
        if (checklistIds.length > 0) {
          await tx.delete(schema.checklistItems).where(sql`${schema.checklistItems.checklistId} = ANY(${checklistIds})`);
          await tx.delete(schema.checklists).where(eq(schema.checklists.cardId, id));
        }
        
        // Delete comments and attachments
        await tx.delete(schema.comments).where(and(
          eq(schema.comments.entityType, "card"),
          eq(schema.comments.entityId, id)
        ));
        await tx.delete(schema.attachments).where(and(
          eq(schema.attachments.entityType, "card"),
          eq(schema.attachments.entityId, id)
        ));
        
        // Delete the card
        await tx.delete(schema.cards).where(eq(schema.cards.id, id));

        // Reorder remaining cards in the list
        await tx.update(schema.cards)
          .set({ 
            position: sql`${schema.cards.position} - 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.cards.listId, cardToDelete.listId),
              gt(schema.cards.position, cardToDelete.position)
            )
          );

        // Get board info for activity logging
        const [list] = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.id, cardToDelete.listId));
        
        if (list) {
          const [board] = await tx.select()
            .from(schema.boards)
            .where(eq(schema.boards.id, list.boardId));

          if (board) {
            await tx.insert(schema.activities).values({
              type: "deleteCard",
              description: `Deleted card: ${cardToDelete.title}`,
              entityType: "list",
              entityId: cardToDelete.listId,
              workspaceId: board.workspaceId,
              userId,
              metadata: { deletedCard: { id: cardToDelete.id, title: cardToDelete.title } }
            });
          }
        }
      });

      res.json({ message: "Card deleted successfully" });
    } catch (error) {
      console.error("Error deleting card:", error);
      if (error.message === "Card not found") {
        return res.status(404).json({ error: "Card not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/cards/:id/copy - Copy card
  router.post("/api/cards/:id/copy", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, listId, position } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const copiedCard = await db.transaction(async (tx) => {
        // Get original card
        const [originalCard] = await tx.select()
          .from(schema.cards)
          .where(eq(schema.cards.id, id));

        if (!originalCard) {
          throw new Error("Card not found");
        }

        // Create new card
        const [newCard] = await tx.insert(schema.cards).values({
          title: title || `${originalCard.title} (Copy)`,
          description: originalCard.description,
          listId: listId || originalCard.listId,
          position: position !== undefined ? position : originalCard.position + 1,
          labels: originalCard.labels,
          coverColor: originalCard.coverColor,
          dueDate: originalCard.dueDate,
          startDate: originalCard.startDate,
          createdById: userId,
        }).returning();

        // Copy card labels
        const cardLabels = await tx.select()
          .from(schema.cardLabels)
          .where(eq(schema.cardLabels.cardId, id));
        
        for (const cardLabel of cardLabels) {
          await tx.insert(schema.cardLabels).values({
            cardId: newCard.id,
            labelId: cardLabel.labelId,
          });
        }

        // Copy checklists
        const checklists = await tx.select()
          .from(schema.checklists)
          .where(eq(schema.checklists.cardId, id))
          .orderBy(schema.checklists.position);

        for (const checklist of checklists) {
          const [newChecklist] = await tx.insert(schema.checklists).values({
            cardId: newCard.id,
            title: checklist.title,
            position: checklist.position,
          }).returning();

          // Copy checklist items
          const items = await tx.select()
            .from(schema.checklistItems)
            .where(eq(schema.checklistItems.checklistId, checklist.id))
            .orderBy(schema.checklistItems.position);

          for (const item of items) {
            await tx.insert(schema.checklistItems).values({
              checklistId: newChecklist.id,
              title: item.title,
              completed: false, // Reset completion status
              position: item.position,
            });
          }
        }

        // Copy custom field values
        const customFieldValues = await tx.select()
          .from(schema.cardCustomFieldValues)
          .where(eq(schema.cardCustomFieldValues.cardId, id));
        
        for (const fieldValue of customFieldValues) {
          await tx.insert(schema.cardCustomFieldValues).values({
            cardId: newCard.id,
            fieldId: fieldValue.fieldId,
            value: fieldValue.value,
          });
        }

        return newCard;
      });

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, copiedCard.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "copyCard",
            description: `Copied card: ${copiedCard.title}`,
            entityType: "card",
            entityId: copiedCard.id,
            workspaceId: board.workspaceId,
            userId,
            metadata: { originalCardId: id, newCardId: copiedCard.id }
          });
        }
      }

      res.status(201).json(copiedCard);
    } catch (error) {
      console.error("Error copying card:", error);
      if (error.message === "Card not found") {
        return res.status(404).json({ error: "Card not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/cards/:id/archive - Archive card
  router.post("/api/cards/:id/archive", async (req, res) => {
    try {
      const { id } = req.params;
      const { archived } = req.body; // true to archive, false to unarchive
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [card] = await db.update(schema.cards)
        .set({ 
          archivedAt: archived ? new Date() : null,
          updatedAt: new Date()
        })
        .where(eq(schema.cards.id, id))
        .returning();

      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: archived ? "archiveCard" : "unarchiveCard",
            description: `${archived ? 'Archived' : 'Unarchived'} card: ${card.title}`,
            entityType: "card",
            entityId: card.id,
            workspaceId: board.workspaceId,
            userId,
            metadata: { archived }
          });
        }
      }

      res.json({ message: `Card ${archived ? 'archived' : 'unarchived'} successfully`, card });
    } catch (error) {
      console.error("Error archiving/unarchiving card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/cards/:id/move - Move card between lists
  router.put("/api/cards/:id/move", async (req, res) => {
    try {
      const { id } = req.params;
      const { listId, position } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!listId) {
        return res.status(400).json({ error: "Target listId is required" });
      }

      const card = await db.transaction(async (tx) => {
        // Get current card info
        const [currentCard] = await tx.select()
          .from(schema.cards)
          .where(eq(schema.cards.id, id));

        if (!currentCard) {
          throw new Error("Card not found");
        }

        // Verify target list exists
        const [targetList] = await tx.select()
          .from(schema.boardLists)
          .where(eq(schema.boardLists.id, listId));

        if (!targetList) {
          throw new Error("Target list not found");
        }

        const isMovingToNewList = listId !== currentCard.listId;

        if (isMovingToNewList) {
          // Close the gap in the original list
          await tx.update(schema.cards)
            .set({ 
              position: sql`${schema.cards.position} - 1`,
              updatedAt: new Date()
            })
            .where(
              and(
                eq(schema.cards.listId, currentCard.listId),
                gt(schema.cards.position, currentCard.position)
              )
            );

          // Make space in the target list
          const targetPosition = position !== undefined ? position : 0;
          await tx.update(schema.cards)
            .set({ 
              position: sql`${schema.cards.position} + 1`,
              updatedAt: new Date()
            })
            .where(
              and(
                eq(schema.cards.listId, listId),
                gte(schema.cards.position, targetPosition)
              )
            );

          // Update the card
          const [updatedCard] = await tx.update(schema.cards)
            .set({
              listId,
              position: targetPosition,
              updatedAt: new Date()
            })
            .where(eq(schema.cards.id, id))
            .returning();

          return updatedCard;
        } else {
          // Moving within the same list
          if (position !== undefined && position !== currentCard.position) {
            const oldPosition = currentCard.position;
            const newPosition = position;

            if (newPosition > oldPosition) {
              // Moving down: shift cards between old and new position up
              await tx.update(schema.cards)
                .set({ 
                  position: sql`${schema.cards.position} - 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.cards.listId, currentCard.listId),
                    gt(schema.cards.position, oldPosition),
                    lte(schema.cards.position, newPosition)
                  )
                );
            } else {
              // Moving up: shift cards between new and old position down
              await tx.update(schema.cards)
                .set({ 
                  position: sql`${schema.cards.position} + 1`,
                  updatedAt: new Date()
                })
                .where(
                  and(
                    eq(schema.cards.listId, currentCard.listId),
                    gte(schema.cards.position, newPosition),
                    lt(schema.cards.position, oldPosition)
                  )
                );
            }

            // Update the card position
            const [updatedCard] = await tx.update(schema.cards)
              .set({
                position: newPosition,
                updatedAt: new Date()
              })
              .where(eq(schema.cards.id, id))
              .returning();

            return updatedCard;
          }
          
          return currentCard; // No position change needed
        }
      });

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "moveCard",
            description: `Moved card: ${card.title}`,
            entityType: "card",
            entityId: card.id,
            workspaceId: board.workspaceId,
            userId,
            metadata: { newListId: listId, newPosition: position }
          });
        }
      }

      res.json(card);
    } catch (error) {
      console.error("Error moving card:", error);
      if (error.message === "Card not found") {
        return res.status(404).json({ error: "Card not found" });
      }
      if (error.message === "Target list not found") {
        return res.status(404).json({ error: "Target list not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/cards/:id/position - Reposition card within same list
  router.put("/api/cards/:id/position", async (req, res) => {
    try {
      const { id } = req.params;
      const { position } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (position === undefined) {
        return res.status(400).json({ error: "Position is required" });
      }

      const card = await db.transaction(async (tx) => {
        // Get current card info
        const [currentCard] = await tx.select()
          .from(schema.cards)
          .where(eq(schema.cards.id, id));

        if (!currentCard) {
          throw new Error("Card not found");
        }

        if (position !== currentCard.position) {
          const oldPosition = currentCard.position;
          const newPosition = position;

          if (newPosition > oldPosition) {
            // Moving down: shift cards between old and new position up
            await tx.update(schema.cards)
              .set({ 
                position: sql`${schema.cards.position} - 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.cards.listId, currentCard.listId),
                  gt(schema.cards.position, oldPosition),
                  lte(schema.cards.position, newPosition)
                )
              );
          } else {
            // Moving up: shift cards between new and old position down
            await tx.update(schema.cards)
              .set({ 
                position: sql`${schema.cards.position} + 1`,
                updatedAt: new Date()
              })
              .where(
                and(
                  eq(schema.cards.listId, currentCard.listId),
                  gte(schema.cards.position, newPosition),
                  lt(schema.cards.position, oldPosition)
                )
              );
          }
        }

        // Update the card position
        const [updatedCard] = await tx.update(schema.cards)
          .set({
            position,
            updatedAt: new Date()
          })
          .where(eq(schema.cards.id, id))
          .returning();

        return updatedCard;
      });

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "repositionCard",
            description: `Repositioned card: ${card.title}`,
            entityType: "card",
            entityId: card.id,
            workspaceId: board.workspaceId,
            userId,
            metadata: { newPosition: position }
          });
        }
      }

      res.json(card);
    } catch (error) {
      console.error("Error repositioning card:", error);
      if (error.message === "Card not found") {
        return res.status(404).json({ error: "Card not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board labels routes
  router.get("/api/boards/:boardId/labels", async (req, res) => {
    try {
      const { boardId } = req.params;
      const labels = await db.select()
        .from(schema.labels)
        .where(eq(schema.labels.boardId, boardId))
        .orderBy(schema.labels.position);
      
      res.json(labels);
    } catch (error) {
      console.error("Error fetching board labels:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/boards/:boardId/labels", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { name, color, position } = req.body;

      if (!name || !color) {
        return res.status(400).json({ error: "Name and color are required" });
      }

      const [label] = await db.insert(schema.labels).values({
        name,
        color,
        position: position || 0,
        boardId,
      }).returning();

      res.status(201).json(label);
    } catch (error) {
      console.error("Error creating label:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.patch("/api/labels/:labelId", async (req, res) => {
    try {
      const { labelId } = req.params;
      const { name, color, position } = req.body;

      const updateData: any = { updatedAt: new Date() };
      if (name !== undefined) updateData.name = name;
      if (color !== undefined) updateData.color = color;
      if (position !== undefined) updateData.position = position;

      const [label] = await db.update(schema.labels)
        .set(updateData)
        .where(eq(schema.labels.id, labelId))
        .returning();

      if (!label) {
        return res.status(404).json({ error: "Label not found" });
      }

      res.json(label);
    } catch (error) {
      console.error("Error updating label:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.delete("/api/labels/:labelId", async (req, res) => {
    try {
      const { labelId } = req.params;

      // First delete all card-label relationships
      await db.delete(schema.cardLabels)
        .where(eq(schema.cardLabels.labelId, labelId));

      // Then delete the label
      const [deletedLabel] = await db.delete(schema.labels)
        .where(eq(schema.labels.id, labelId))
        .returning();

      if (!deletedLabel) {
        return res.status(404).json({ error: "Label not found" });
      }

      res.json({ message: "Label deleted successfully" });
    } catch (error) {
      console.error("Error deleting label:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Card labels routes
  router.post("/api/cards/:cardId/labels/:labelId", async (req, res) => {
    try {
      const { cardId, labelId } = req.params;

      // Check if the relationship already exists
      const existing = await db.select()
        .from(schema.cardLabels)
        .where(and(
          eq(schema.cardLabels.cardId, cardId),
          eq(schema.cardLabels.labelId, labelId)
        ));

      if (existing.length > 0) {
        return res.status(409).json({ error: "Label already assigned to card" });
      }

      const [cardLabel] = await db.insert(schema.cardLabels).values({
        cardId,
        labelId,
      }).returning();

      res.status(201).json(cardLabel);
    } catch (error) {
      console.error("Error adding label to card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.delete("/api/cards/:cardId/labels/:labelId", async (req, res) => {
    try {
      const { cardId, labelId } = req.params;

      const [deletedCardLabel] = await db.delete(schema.cardLabels)
        .where(and(
          eq(schema.cardLabels.cardId, cardId),
          eq(schema.cardLabels.labelId, labelId)
        ))
        .returning();

      if (!deletedCardLabel) {
        return res.status(404).json({ error: "Card label relationship not found" });
      }

      res.json({ message: "Label removed from card successfully" });
    } catch (error) {
      console.error("Error removing label from card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Board members routes
  router.get("/api/boards/:boardId/members", async (req, res) => {
    try {
      const { boardId } = req.params;
      
      // Get board to find workspace
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Get workspace members (in Trello-like systems, board members are workspace members with board access)
      const members = await db.select({
        id: schema.workspaceMembers.id,
        userId: schema.workspaceMembers.userId,
        role: schema.workspaceMembers.role,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.workspaceMembers)
      .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
      .where(eq(schema.workspaceMembers.workspaceId, board.workspaceId));
      
      res.json(members);
    } catch (error) {
      console.error("Error fetching board members:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:boardId/members - Add member to board
  router.post("/api/boards/:boardId/members", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { userId, userEmail, role } = req.body;
      const currentUserId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!currentUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get board to find workspace
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      let targetUserId = userId;
      
      // If userId not provided, try to find user by email
      if (!targetUserId && userEmail) {
        const [user] = await db.select()
          .from(schema.users)
          .where(eq(schema.users.email, userEmail));
        
        if (!user) {
          return res.status(404).json({ error: "User not found with provided email" });
        }
        targetUserId = user.id;
      }

      if (!targetUserId) {
        return res.status(400).json({ error: "Either userId or userEmail is required" });
      }

      // Check if user is already a member of the workspace
      const [existingMember] = await db.select()
        .from(schema.workspaceMembers)
        .where(and(
          eq(schema.workspaceMembers.workspaceId, board.workspaceId),
          eq(schema.workspaceMembers.userId, targetUserId)
        ));

      if (existingMember) {
        return res.status(409).json({ error: "User is already a member of this board's workspace" });
      }

      // Add user to workspace (which gives them board access)
      const [newMember] = await db.insert(schema.workspaceMembers).values({
        workspaceId: board.workspaceId,
        userId: targetUserId,
        role: role || "member"
      }).returning();

      // Get user info for response
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, targetUserId));

      // Log activity
      await db.insert(schema.activities).values({
        type: "addMemberToBoard",
        description: `Added member to board: ${user?.name || targetUserId}`,
        entityType: "board",
        entityId: boardId,
        workspaceId: board.workspaceId,
        userId: currentUserId,
        metadata: { addedUserId: targetUserId, role: newMember.role }
      });

      const responseData = {
        id: newMember.id,
        userId: newMember.userId,
        role: newMember.role,
        user: {
          id: user?.id,
          email: user?.email,
          name: user?.name,
          avatar: user?.avatar,
        }
      };

      res.status(201).json(responseData);
    } catch (error) {
      console.error("Error adding board member:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/boards/:boardId/members/:memberId - Update member role
  router.put("/api/boards/:boardId/members/:memberId", async (req, res) => {
    try {
      const { boardId, memberId } = req.params;
      const { role } = req.body;
      const currentUserId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!currentUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!role) {
        return res.status(400).json({ error: "Role is required" });
      }

      // Validate role
      const validRoles = ["owner", "admin", "member", "viewer"];
      if (!validRoles.includes(role)) {
        return res.status(400).json({ error: "Invalid role. Must be one of: owner, admin, member, viewer" });
      }

      // Get board to find workspace
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Update member role
      const [updatedMember] = await db.update(schema.workspaceMembers)
        .set({ role, updatedAt: new Date() })
        .where(and(
          eq(schema.workspaceMembers.id, memberId),
          eq(schema.workspaceMembers.workspaceId, board.workspaceId)
        ))
        .returning();

      if (!updatedMember) {
        return res.status(404).json({ error: "Member not found" });
      }

      // Get user info for response and activity
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, updatedMember.userId));

      // Log activity
      await db.insert(schema.activities).values({
        type: "updateMemberRole",
        description: `Updated member role: ${user?.name || updatedMember.userId} is now ${role}`,
        entityType: "board",
        entityId: boardId,
        workspaceId: board.workspaceId,
        userId: currentUserId,
        metadata: { memberId, newRole: role, memberUserId: updatedMember.userId }
      });

      const responseData = {
        id: updatedMember.id,
        userId: updatedMember.userId,
        role: updatedMember.role,
        user: {
          id: user?.id,
          email: user?.email,
          name: user?.name,
          avatar: user?.avatar,
        }
      };

      res.json(responseData);
    } catch (error) {
      console.error("Error updating board member:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/boards/:boardId/members/:memberId - Remove member from board
  router.delete("/api/boards/:boardId/members/:memberId", async (req, res) => {
    try {
      const { boardId, memberId } = req.params;
      const currentUserId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!currentUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get board to find workspace
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      await db.transaction(async (tx) => {
        // Get member info before deletion
        const [memberToDelete] = await tx.select()
          .from(schema.workspaceMembers)
          .where(and(
            eq(schema.workspaceMembers.id, memberId),
            eq(schema.workspaceMembers.workspaceId, board.workspaceId)
          ));

        if (!memberToDelete) {
          throw new Error("Member not found");
        }

        // Get user info for activity logging
        const [user] = await tx.select()
          .from(schema.users)
          .where(eq(schema.users.id, memberToDelete.userId));

        // Remove member from workspace (which removes board access)
        await tx.delete(schema.workspaceMembers)
          .where(eq(schema.workspaceMembers.id, memberId));

        // Remove user from any card assignments in this workspace
        // Get all boards in this workspace
        const workspaceBoards = await tx.select()
          .from(schema.boards)
          .where(eq(schema.boards.workspaceId, board.workspaceId));
        
        for (const workspaceBoard of workspaceBoards) {
          // Get all lists in the board
          const lists = await tx.select()
            .from(schema.boardLists)
            .where(eq(schema.boardLists.boardId, workspaceBoard.id));
          
          const listIds = lists.map(list => list.id);
          if (listIds.length > 0) {
            // Remove user from card assignments and card members
            await tx.update(schema.cards)
              .set({ assigneeId: null })
              .where(and(
                sql`${schema.cards.listId} = ANY(${listIds})`,
                eq(schema.cards.assigneeId, memberToDelete.userId)
              ));
              
            // Remove from card members
            const cards = await tx.select()
              .from(schema.cards)
              .where(sql`${schema.cards.listId} = ANY(${listIds})`);
            
            const cardIds = cards.map(card => card.id);
            if (cardIds.length > 0) {
              await tx.delete(schema.cardMembers)
                .where(and(
                  sql`${schema.cardMembers.cardId} = ANY(${cardIds})`,
                  eq(schema.cardMembers.userId, memberToDelete.userId)
                ));
            }
          }
        }

        // Log activity
        await tx.insert(schema.activities).values({
          type: "removeMemberFromBoard",
          description: `Removed member from board: ${user?.name || memberToDelete.userId}`,
          entityType: "board",
          entityId: boardId,
          workspaceId: board.workspaceId,
          userId: currentUserId,
          metadata: { removedUserId: memberToDelete.userId, removedMemberId: memberId }
        });
      });

      res.json({ message: "Member removed from board successfully" });
    } catch (error) {
      console.error("Error removing board member:", error);
      if (error.message === "Member not found") {
        return res.status(404).json({ error: "Member not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET /api/boards/:boardId/members/:memberId - Get specific member info
  router.get("/api/boards/:boardId/members/:memberId", async (req, res) => {
    try {
      const { boardId, memberId } = req.params;
      
      // Get board to find workspace
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Get specific member
      const [member] = await db.select({
        id: schema.workspaceMembers.id,
        userId: schema.workspaceMembers.userId,
        role: schema.workspaceMembers.role,
        createdAt: schema.workspaceMembers.createdAt,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.workspaceMembers)
      .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
      .where(and(
        eq(schema.workspaceMembers.id, memberId),
        eq(schema.workspaceMembers.workspaceId, board.workspaceId)
      ));
      
      if (!member) {
        return res.status(404).json({ error: "Member not found" });
      }
      
      res.json(member);
    } catch (error) {
      console.error("Error fetching board member:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Individual database routes
  router.get("/api/databases/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const [database] = await db.select()
        .from(schema.databases)
        .where(eq(schema.databases.id, id));
      
      if (!database) {
        return res.status(404).json({ error: "Database not found" });
      }
      
      res.json(database);
    } catch (error) {
      console.error("Error fetching database:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.get("/api/databases/:id/entries", async (req, res) => {
    try {
      const { id } = req.params;
      const entries = await db.select()
        .from(schema.databaseEntries)
        .where(eq(schema.databaseEntries.databaseId, id))
        .orderBy(desc(schema.databaseEntries.createdAt));
      
      res.json(entries);
    } catch (error) {
      console.error("Error fetching database entries:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  router.post("/api/databases/:id/entries", async (req, res) => {
    try {
      const { id } = req.params;
      const { data } = req.body;

      if (!data) {
        return res.status(400).json({ error: "Data is required" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      const [entry] = await db.insert(schema.databaseEntries).values({
        data,
        databaseId: id,
        createdById: userId,
      }).returning();

      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating database entry:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Checklist routes
  // GET /api/cards/:cardId/checklists - listar checklists do cartão
  router.get("/api/cards/:cardId/checklists", async (req, res) => {
    try {
      const { cardId } = req.params;
      
      const checklists = await db.select()
        .from(schema.checklists)
        .where(eq(schema.checklists.cardId, cardId))
        .orderBy(schema.checklists.position);
      
      // Para cada checklist, buscar os items
      const checklistsWithItems = await Promise.all(
        checklists.map(async (checklist) => {
          const items = await db.select()
            .from(schema.checklistItems)
            .where(eq(schema.checklistItems.checklistId, checklist.id))
            .orderBy(schema.checklistItems.position);
          
          const completedCount = items.filter(item => item.completed).length;
          const totalCount = items.length;
          
          return {
            ...checklist,
            items,
            progress: { completed: completedCount, total: totalCount }
          };
        })
      );
      
      res.json(checklistsWithItems);
    } catch (error) {
      console.error("Error fetching card checklists:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/cards/:cardId/checklists - criar checklist
  router.post("/api/cards/:cardId/checklists", async (req, res) => {
    try {
      const { cardId } = req.params;
      const { title } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      // Get next position
      const lastChecklist = await db.select()
        .from(schema.checklists)
        .where(eq(schema.checklists.cardId, cardId))
        .orderBy(desc(schema.checklists.position))
        .limit(1);
      
      const nextPosition = lastChecklist.length > 0 ? lastChecklist[0].position + 1 : 0;

      const [checklist] = await db.insert(schema.checklists).values({
        cardId,
        title,
        position: nextPosition,
      }).returning();

      res.status(201).json({
        ...checklist,
        items: [],
        progress: { completed: 0, total: 0 }
      });
    } catch (error) {
      console.error("Error creating checklist:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PATCH /api/checklists/:checklistId - editar checklist (título)
  router.patch("/api/checklists/:checklistId", async (req, res) => {
    try {
      const { checklistId } = req.params;
      const { title } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      const [checklist] = await db.update(schema.checklists)
        .set({ 
          title, 
          updatedAt: new Date() 
        })
        .where(eq(schema.checklists.id, checklistId))
        .returning();

      if (!checklist) {
        return res.status(404).json({ error: "Checklist not found" });
      }

      res.json(checklist);
    } catch (error) {
      console.error("Error updating checklist:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/checklists/:checklistId - deletar checklist
  router.delete("/api/checklists/:checklistId", async (req, res) => {
    try {
      const { checklistId } = req.params;

      await db.transaction(async (tx) => {
        // First delete all checklist items
        await tx.delete(schema.checklistItems)
          .where(eq(schema.checklistItems.checklistId, checklistId));

        // Then delete the checklist
        const [deletedChecklist] = await tx.delete(schema.checklists)
          .where(eq(schema.checklists.id, checklistId))
          .returning();

        if (!deletedChecklist) {
          throw new Error("Checklist not found");
        }

        // Reorder remaining checklists
        await tx.update(schema.checklists)
          .set({ 
            position: sql`${schema.checklists.position} - 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.checklists.cardId, deletedChecklist.cardId),
              gt(schema.checklists.position, deletedChecklist.position)
            )
          );
      });

      res.json({ message: "Checklist deleted successfully" });
    } catch (error) {
      console.error("Error deleting checklist:", error);
      if (error.message === "Checklist not found") {
        return res.status(404).json({ error: "Checklist not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/checklists/:checklistId/items - adicionar item
  router.post("/api/checklists/:checklistId/items", async (req, res) => {
    try {
      const { checklistId } = req.params;
      const { title } = req.body;

      if (!title) {
        return res.status(400).json({ error: "Title is required" });
      }

      // Get next position
      const lastItem = await db.select()
        .from(schema.checklistItems)
        .where(eq(schema.checklistItems.checklistId, checklistId))
        .orderBy(desc(schema.checklistItems.position))
        .limit(1);
      
      const nextPosition = lastItem.length > 0 ? lastItem[0].position + 1 : 0;

      const [item] = await db.insert(schema.checklistItems).values({
        checklistId,
        title,
        completed: false,
        position: nextPosition,
      }).returning();

      res.status(201).json(item);
    } catch (error) {
      console.error("Error creating checklist item:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PATCH /api/checklist-items/:itemId - editar item (título, completed)
  router.patch("/api/checklist-items/:itemId", async (req, res) => {
    try {
      const { itemId } = req.params;
      const { title, completed } = req.body;

      const updateData: any = { updatedAt: new Date() };
      if (title !== undefined) updateData.title = title;
      if (completed !== undefined) updateData.completed = completed;

      const [item] = await db.update(schema.checklistItems)
        .set(updateData)
        .where(eq(schema.checklistItems.id, itemId))
        .returning();

      if (!item) {
        return res.status(404).json({ error: "Checklist item not found" });
      }

      res.json(item);
    } catch (error) {
      console.error("Error updating checklist item:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/checklist-items/:itemId - deletar item
  router.delete("/api/checklist-items/:itemId", async (req, res) => {
    try {
      const { itemId } = req.params;

      await db.transaction(async (tx) => {
        // Get item info before deletion
        const [itemToDelete] = await tx.select()
          .from(schema.checklistItems)
          .where(eq(schema.checklistItems.id, itemId));

        if (!itemToDelete) {
          throw new Error("Checklist item not found");
        }

        // Delete the item
        await tx.delete(schema.checklistItems)
          .where(eq(schema.checklistItems.id, itemId));

        // Reorder remaining items
        await tx.update(schema.checklistItems)
          .set({ 
            position: sql`${schema.checklistItems.position} - 1`,
            updatedAt: new Date()
          })
          .where(
            and(
              eq(schema.checklistItems.checklistId, itemToDelete.checklistId),
              gt(schema.checklistItems.position, itemToDelete.position)
            )
          );
      });

      res.json({ message: "Checklist item deleted successfully" });
    } catch (error) {
      console.error("Error deleting checklist item:", error);
      if (error.message === "Checklist item not found") {
        return res.status(404).json({ error: "Checklist item not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/checklists/:checklistId/items/reorder - reordenar itens
  router.put("/api/checklists/:checklistId/items/reorder", async (req, res) => {
    try {
      const { checklistId } = req.params;
      const { itemIds } = req.body; // Array of item IDs in new order

      if (!Array.isArray(itemIds)) {
        return res.status(400).json({ error: "itemIds must be an array" });
      }

      await db.transaction(async (tx) => {
        // Update positions for all items
        for (let i = 0; i < itemIds.length; i++) {
          await tx.update(schema.checklistItems)
            .set({ 
              position: i,
              updatedAt: new Date()
            })
            .where(
              and(
                eq(schema.checklistItems.id, itemIds[i]),
                eq(schema.checklistItems.checklistId, checklistId)
              )
            );
        }
      });

      // Return updated items
      const items = await db.select()
        .from(schema.checklistItems)
        .where(eq(schema.checklistItems.checklistId, checklistId))
        .orderBy(schema.checklistItems.position);

      res.json(items);
    } catch (error) {
      console.error("Error reordering checklist items:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Multer configuration for file uploads
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const uploadsPath = path.join(__dirname, '../uploads');

  // Ensure uploads directory exists
  if (!fs.existsSync(uploadsPath)) {
    fs.mkdirSync(uploadsPath, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: function (req, file, cb) {
      cb(null, uploadsPath);
    },
    filename: function (req, file, cb) {
      // Generate unique filename with original extension
      const uniqueName = nanoid(16);
      const ext = path.extname(file.originalname);
      cb(null, uniqueName + ext);
    }
  });

  const fileFilter = (req: any, file: any, cb: any) => {
    // Allowed file types (Trello-like)
    const allowedTypes = [
      // Images
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/bmp',
      // Documents
      'application/pdf',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      // Text files
      'text/plain', 'text/csv',
      // Archives
      'application/zip', 'application/x-zip-compressed',
      // Others
      'application/json'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Tipo de arquivo não permitido'), false);
    }
  };

  const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
      fileSize: 10 * 1024 * 1024 // 10MB limit
    }
  });

  // GET /api/cards/:cardId/attachments - List card attachments
  router.get("/api/cards/:cardId/attachments", async (req, res) => {
    try {
      const { cardId } = req.params;
      
      const attachments = await db.select()
        .from(schema.attachments)
        .where(and(
          eq(schema.attachments.entityType, 'card'),
          eq(schema.attachments.entityId, cardId)
        ))
        .orderBy(desc(schema.attachments.createdAt));
      
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/cards/:cardId/attachments - Upload file attachment
  router.post("/api/cards/:cardId/attachments", upload.single('file'), async (req, res) => {
    try {
      const { cardId } = req.params;
      
      if (!req.file) {
        return res.status(400).json({ error: "Nenhum arquivo enviado" });
      }

      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId))
        .limit(1);

      if (!card) {
        // Clean up uploaded file if card doesn't exist
        fs.unlinkSync(req.file.path);
        return res.status(404).json({ error: "Card not found" });
      }

      const fileUrl = `/uploads/${req.file.filename}`;
      
      const [attachment] = await db.insert(schema.attachments).values({
        filename: req.file.originalname,
        url: fileUrl,
        size: req.file.size,
        mimeType: req.file.mimetype,
        entityType: 'card',
        entityId: cardId,
        uploadedById: userId,
      }).returning();

      res.status(201).json(attachment);
    } catch (error) {
      console.error("Error uploading attachment:", error);
      
      // Clean up file if database operation failed
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: "Arquivo muito grande. Limite máximo: 10MB" });
      }
      
      if (error.message === 'Tipo de arquivo não permitido') {
        return res.status(400).json({ error: error.message });
      }
      
      res.status(500).json({ error: "Erro interno do servidor" });
    }
  });

  // DELETE /api/attachments/:attachmentId - Delete attachment
  router.delete("/api/attachments/:attachmentId", async (req, res) => {
    try {
      const { attachmentId } = req.params;
      
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get attachment info before deletion
      const [attachment] = await db.select()
        .from(schema.attachments)
        .where(eq(schema.attachments.id, attachmentId))
        .limit(1);

      if (!attachment) {
        return res.status(404).json({ error: "Attachment not found" });
      }

      // Delete from database
      await db.delete(schema.attachments)
        .where(eq(schema.attachments.id, attachmentId));

      // Delete physical file
      const filename = attachment.url.split('/').pop();
      if (filename) {
        const filePath = path.join(uploadsPath, filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }

      res.json({ message: "Attachment deleted successfully" });
    } catch (error) {
      console.error("Error deleting attachment:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Comments/Activities API
  // GET /api/cards/:cardId/comments - List card comments
  router.get("/api/cards/:cardId/comments", async (req, res) => {
    try {
      const { cardId } = req.params;
      
      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Get comments for this card
      const comments = await db.select({
        id: schema.comments.id,
        content: schema.comments.content,
        parentId: schema.comments.parentId,
        createdAt: schema.comments.createdAt,
        updatedAt: schema.comments.updatedAt,
        createdBy: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.comments)
      .innerJoin(schema.users, eq(schema.comments.createdById, schema.users.id))
      .where(and(
        eq(schema.comments.entityType, "card"),
        eq(schema.comments.entityId, cardId)
      ))
      .orderBy(desc(schema.comments.createdAt));
      
      res.json(comments);
    } catch (error) {
      console.error("Error fetching card comments:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/cards/:cardId/comments - Create comment
  router.post("/api/cards/:cardId/comments", async (req, res) => {
    try {
      const { cardId } = req.params;
      const { content, parentId } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!content || content.trim().length === 0) {
        return res.status(400).json({ error: "Comment content is required" });
      }

      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // If parentId is provided, verify parent comment exists
      if (parentId) {
        const [parentComment] = await db.select()
          .from(schema.comments)
          .where(and(
            eq(schema.comments.id, parentId),
            eq(schema.comments.entityType, "card"),
            eq(schema.comments.entityId, cardId)
          ));
        
        if (!parentComment) {
          return res.status(404).json({ error: "Parent comment not found" });
        }
      }

      // Create comment
      const [comment] = await db.insert(schema.comments).values({
        content: content.trim(),
        entityType: "card",
        entityId: cardId,
        parentId,
        createdById: userId,
      }).returning();

      // Get user info for response
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, userId));

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "commentCard",
            description: `Added comment to card: ${card.title}`,
            entityType: "card",
            entityId: cardId,
            workspaceId: board.workspaceId,
            userId,
            metadata: { commentId: comment.id, isReply: !!parentId }
          });
        }
      }

      const responseData = {
        id: comment.id,
        content: comment.content,
        parentId: comment.parentId,
        createdAt: comment.createdAt,
        updatedAt: comment.updatedAt,
        createdBy: {
          id: user?.id,
          email: user?.email,
          name: user?.name,
          avatar: user?.avatar,
        }
      };

      res.status(201).json(responseData);
    } catch (error) {
      console.error("Error creating comment:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/comments/:commentId - Update comment
  router.put("/api/comments/:commentId", async (req, res) => {
    try {
      const { commentId } = req.params;
      const { content } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!content || content.trim().length === 0) {
        return res.status(400).json({ error: "Comment content is required" });
      }

      // Get comment to verify ownership and existence
      const [existingComment] = await db.select()
        .from(schema.comments)
        .where(eq(schema.comments.id, commentId));
      
      if (!existingComment) {
        return res.status(404).json({ error: "Comment not found" });
      }

      // Verify user is the comment author
      if (existingComment.createdById !== userId) {
        return res.status(403).json({ error: "You can only edit your own comments" });
      }

      // Update comment
      const [updatedComment] = await db.update(schema.comments)
        .set({
          content: content.trim(),
          updatedAt: new Date()
        })
        .where(eq(schema.comments.id, commentId))
        .returning();

      // Get user info for response
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, userId));

      // Log activity if it's a card comment
      if (existingComment.entityType === "card") {
        const [card] = await db.select()
          .from(schema.cards)
          .where(eq(schema.cards.id, existingComment.entityId));
        
        if (card) {
          const [list] = await db.select()
            .from(schema.boardLists)
            .where(eq(schema.boardLists.id, card.listId));
          
          if (list) {
            const [board] = await db.select()
              .from(schema.boards)
              .where(eq(schema.boards.id, list.boardId));

            if (board) {
              await db.insert(schema.activities).values({
                type: "updateComment",
                description: `Updated comment on card: ${card.title}`,
                entityType: "card",
                entityId: existingComment.entityId,
                workspaceId: board.workspaceId,
                userId,
                metadata: { commentId: updatedComment.id }
              });
            }
          }
        }
      }

      const responseData = {
        id: updatedComment.id,
        content: updatedComment.content,
        parentId: updatedComment.parentId,
        createdAt: updatedComment.createdAt,
        updatedAt: updatedComment.updatedAt,
        createdBy: {
          id: user?.id,
          email: user?.email,
          name: user?.name,
          avatar: user?.avatar,
        }
      };

      res.json(responseData);
    } catch (error) {
      console.error("Error updating comment:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/comments/:commentId - Delete comment
  router.delete("/api/comments/:commentId", async (req, res) => {
    try {
      const { commentId } = req.params;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      await db.transaction(async (tx) => {
        // Get comment to verify ownership and existence
        const [existingComment] = await tx.select()
          .from(schema.comments)
          .where(eq(schema.comments.id, commentId));
        
        if (!existingComment) {
          throw new Error("Comment not found");
        }

        // Verify user is the comment author
        if (existingComment.createdById !== userId) {
          throw new Error("You can only delete your own comments");
        }

        // Delete all replies to this comment first
        await tx.delete(schema.comments)
          .where(eq(schema.comments.parentId, commentId));

        // Delete the comment
        await tx.delete(schema.comments)
          .where(eq(schema.comments.id, commentId));

        // Log activity if it's a card comment
        if (existingComment.entityType === "card") {
          const [card] = await tx.select()
            .from(schema.cards)
            .where(eq(schema.cards.id, existingComment.entityId));
          
          if (card) {
            const [list] = await tx.select()
              .from(schema.boardLists)
              .where(eq(schema.boardLists.id, card.listId));
            
            if (list) {
              const [board] = await tx.select()
                .from(schema.boards)
                .where(eq(schema.boards.id, list.boardId));

              if (board) {
                await tx.insert(schema.activities).values({
                  type: "deleteComment",
                  description: `Deleted comment from card: ${card.title}`,
                  entityType: "card",
                  entityId: existingComment.entityId,
                  workspaceId: board.workspaceId,
                  userId,
                  metadata: { deletedCommentId: commentId }
                });
              }
            }
          }
        }
      });

      res.json({ message: "Comment deleted successfully" });
    } catch (error) {
      console.error("Error deleting comment:", error);
      if (error.message === "Comment not found") {
        return res.status(404).json({ error: "Comment not found" });
      }
      if (error.message === "You can only delete your own comments") {
        return res.status(403).json({ error: "You can only delete your own comments" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET /api/boards/:boardId/activities - Get board activity history
  router.get("/api/boards/:boardId/activities", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { limit = 50, offset = 0, filter = "all" } = req.query;
      
      // Get board to find workspace
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Build filter conditions
      let filterConditions = [eq(schema.activities.workspaceId, board.workspaceId)];
      
      // Add entity type filter for board-related activities
      if (filter === "board") {
        filterConditions.push(eq(schema.activities.entityType, "board"));
        filterConditions.push(eq(schema.activities.entityId, boardId));
      } else if (filter === "cards") {
        filterConditions.push(eq(schema.activities.entityType, "card"));
      } else if (filter === "lists") {
        filterConditions.push(eq(schema.activities.entityType, "list"));
      } else if (filter === "members") {
        filterConditions.push(sql`${schema.activities.type} LIKE '%Member%'`);
      } else if (filter === "comments") {
        filterConditions.push(sql`${schema.activities.type} LIKE '%comment%'`);
      }
      // "all" shows everything in the workspace

      // Get activities
      const activities = await db.select({
        id: schema.activities.id,
        type: schema.activities.type,
        description: schema.activities.description,
        entityType: schema.activities.entityType,
        entityId: schema.activities.entityId,
        metadata: schema.activities.metadata,
        createdAt: schema.activities.createdAt,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.activities)
      .innerJoin(schema.users, eq(schema.activities.userId, schema.users.id))
      .where(and(...filterConditions))
      .orderBy(desc(schema.activities.createdAt))
      .limit(parseInt(limit as string))
      .offset(parseInt(offset as string));
      
      // Get total count for pagination
      const [{ count }] = await db.select({ count: sql`count(*)`.as('count') })
        .from(schema.activities)
        .where(and(...filterConditions));
      
      res.json({
        activities,
        pagination: {
          total: parseInt(count as string),
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
          hasMore: parseInt(offset as string) + parseInt(limit as string) < parseInt(count as string)
        }
      });
    } catch (error) {
      console.error("Error fetching board activities:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET /api/activities/:activityId - Get specific activity
  router.get("/api/activities/:activityId", async (req, res) => {
    try {
      const { activityId } = req.params;
      
      const [activity] = await db.select({
        id: schema.activities.id,
        type: schema.activities.type,
        description: schema.activities.description,
        entityType: schema.activities.entityType,
        entityId: schema.activities.entityId,
        metadata: schema.activities.metadata,
        createdAt: schema.activities.createdAt,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.activities)
      .innerJoin(schema.users, eq(schema.activities.userId, schema.users.id))
      .where(eq(schema.activities.id, activityId));
      
      if (!activity) {
        return res.status(404).json({ error: "Activity not found" });
      }
      
      res.json(activity);
    } catch (error) {
      console.error("Error fetching activity:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Advanced Features API
  // GET /api/boards/:boardId/search - Search in board
  router.get("/api/boards/:boardId/search", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { 
        query = '', 
        type = 'all',  // 'all', 'cards', 'lists', 'labels', 'members'
        labels = '',   // comma-separated label names/colors
        members = '',  // comma-separated member names/emails
        due = '',      // 'overdue', 'today', 'week', 'month', 'none'
        archived = 'false' // 'true', 'false', 'all'
      } = req.query;
      
      // Get board to verify it exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      const results: any = {
        cards: [],
        lists: [],
        labels: [],
        members: [],
        totalResults: 0
      };

      const searchQuery = query.toLowerCase().trim();

      // Search Cards
      if (type === 'all' || type === 'cards') {
        let cardConditions = [
          eq(schema.boardLists.boardId, boardId)
        ];

        // Text search in title and description
        if (searchQuery) {
          cardConditions.push(
            sql`(LOWER(${schema.cards.title}) LIKE ${`%${searchQuery}%`} OR LOWER(${schema.cards.description}) LIKE ${`%${searchQuery}%`})`
          );
        }

        // Archive filter
        if (archived === 'true') {
          cardConditions.push(sql`${schema.cards.archivedAt} IS NOT NULL`);
        } else if (archived === 'false') {
          cardConditions.push(sql`${schema.cards.archivedAt} IS NULL`);
        }

        // Due date filter
        if (due && due !== 'none') {
          const now = new Date();
          switch (due) {
            case 'overdue':
              cardConditions.push(and(
                sql`${schema.cards.dueDate} IS NOT NULL`,
                lt(schema.cards.dueDate, now)
              ));
              break;
            case 'today':
              const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
              const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
              cardConditions.push(and(
                sql`${schema.cards.dueDate} IS NOT NULL`,
                gte(schema.cards.dueDate, startOfDay),
                lte(schema.cards.dueDate, endOfDay)
              ));
              break;
            case 'week':
              const nextWeek = new Date(now);
              nextWeek.setDate(now.getDate() + 7);
              cardConditions.push(and(
                sql`${schema.cards.dueDate} IS NOT NULL`,
                gte(schema.cards.dueDate, now),
                lte(schema.cards.dueDate, nextWeek)
              ));
              break;
            case 'month':
              const nextMonth = new Date(now);
              nextMonth.setMonth(now.getMonth() + 1);
              cardConditions.push(and(
                sql`${schema.cards.dueDate} IS NOT NULL`,
                gte(schema.cards.dueDate, now),
                lte(schema.cards.dueDate, nextMonth)
              ));
              break;
          }
        } else if (due === 'none') {
          cardConditions.push(sql`${schema.cards.dueDate} IS NULL`);
        }

        const cards = await db.select({
          id: schema.cards.id,
          title: schema.cards.title,
          description: schema.cards.description,
          dueDate: schema.cards.dueDate,
          position: schema.cards.position,
          labels: schema.cards.labels,
          coverColor: schema.cards.coverColor,
          archivedAt: schema.cards.archivedAt,
          createdAt: schema.cards.createdAt,
          listId: schema.cards.listId,
          listTitle: schema.boardLists.title,
          assignee: {
            id: schema.users.id,
            name: schema.users.name,
            email: schema.users.email,
            avatar: schema.users.avatar,
          }
        })
        .from(schema.cards)
        .innerJoin(schema.boardLists, eq(schema.cards.listId, schema.boardLists.id))
        .leftJoin(schema.users, eq(schema.cards.assigneeId, schema.users.id))
        .where(and(...cardConditions))
        .orderBy(desc(schema.cards.createdAt));

        // Filter by labels if specified
        let filteredCards = cards;
        if (labels) {
          const labelFilters = labels.split(',').map(l => l.trim().toLowerCase());
          filteredCards = [];
          
          for (const card of cards) {
            // Get card labels
            const cardLabels = await db.select({
              name: schema.labels.name,
              color: schema.labels.color
            })
            .from(schema.cardLabels)
            .innerJoin(schema.labels, eq(schema.cardLabels.labelId, schema.labels.id))
            .where(eq(schema.cardLabels.cardId, card.id));
            
            const hasMatchingLabel = cardLabels.some(label => 
              labelFilters.some(filter => 
                label.name.toLowerCase().includes(filter) || 
                label.color.toLowerCase().includes(filter)
              )
            );
            
            if (hasMatchingLabel) {
              filteredCards.push({ ...card, cardLabels });
            }
          }
        }

        // Filter by members if specified
        if (members) {
          const memberFilters = members.split(',').map(m => m.trim().toLowerCase());
          const finalCards = [];
          
          for (const card of filteredCards) {
            // Check assignee
            const hasMatchingAssignee = card.assignee && (
              card.assignee.name.toLowerCase().includes(memberFilters[0]) ||
              card.assignee.email.toLowerCase().includes(memberFilters[0])
            );
            
            // Check card members
            const cardMembers = await db.select({
              name: schema.users.name,
              email: schema.users.email
            })
            .from(schema.cardMembers)
            .innerJoin(schema.users, eq(schema.cardMembers.userId, schema.users.id))
            .where(eq(schema.cardMembers.cardId, card.id));
            
            const hasMatchingMember = cardMembers.some(member => 
              memberFilters.some(filter => 
                member.name.toLowerCase().includes(filter) || 
                member.email.toLowerCase().includes(filter)
              )
            );
            
            if (hasMatchingAssignee || hasMatchingMember) {
              finalCards.push(card);
            }
          }
          
          filteredCards = finalCards;
        }

        results.cards = filteredCards;
      }

      // Search Lists
      if (type === 'all' || type === 'lists') {
        let listConditions = [eq(schema.boardLists.boardId, boardId)];
        
        if (searchQuery) {
          listConditions.push(
            sql`LOWER(${schema.boardLists.title}) LIKE ${`%${searchQuery}%`}`
          );
        }

        if (archived === 'true') {
          listConditions.push(sql`${schema.boardLists.archivedAt} IS NOT NULL`);
        } else if (archived === 'false') {
          listConditions.push(sql`${schema.boardLists.archivedAt} IS NULL`);
        }

        const lists = await db.select()
          .from(schema.boardLists)
          .where(and(...listConditions))
          .orderBy(schema.boardLists.position);
          
        results.lists = lists;
      }

      // Search Labels
      if (type === 'all' || type === 'labels') {
        let labelConditions = [eq(schema.labels.boardId, boardId)];
        
        if (searchQuery) {
          labelConditions.push(
            sql`(LOWER(${schema.labels.name}) LIKE ${`%${searchQuery}%`} OR LOWER(${schema.labels.color}) LIKE ${`%${searchQuery}%`})`
          );
        }

        const boardLabels = await db.select()
          .from(schema.labels)
          .where(and(...labelConditions))
          .orderBy(schema.labels.position);
          
        results.labels = boardLabels;
      }

      // Search Members
      if (type === 'all' || type === 'members') {
        let memberConditions = [eq(schema.workspaceMembers.workspaceId, board.workspaceId)];
        
        if (searchQuery) {
          memberConditions.push(
            sql`(LOWER(${schema.users.name}) LIKE ${`%${searchQuery}%`} OR LOWER(${schema.users.email}) LIKE ${`%${searchQuery}%`})`
          );
        }

        const boardMembers = await db.select({
          id: schema.workspaceMembers.id,
          userId: schema.workspaceMembers.userId,
          role: schema.workspaceMembers.role,
          user: {
            id: schema.users.id,
            email: schema.users.email,
            name: schema.users.name,
            avatar: schema.users.avatar,
          }
        })
        .from(schema.workspaceMembers)
        .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
        .where(and(...memberConditions));
          
        results.members = boardMembers;
      }

      // Calculate total results
      results.totalResults = results.cards.length + results.lists.length + results.labels.length + results.members.length;
      
      res.json(results);
    } catch (error) {
      console.error("Error searching board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET /api/boards/:boardId/filters - Get saved filters
  router.get("/api/boards/:boardId/filters", async (req, res) => {
    try {
      const { boardId } = req.params;
      
      // Get board to verify it exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Get filter activities (we store filters as activities with specific type)
      const filterActivities = await db.select({
        id: schema.activities.id,
        description: schema.activities.description,
        metadata: schema.activities.metadata,
        createdAt: schema.activities.createdAt,
        user: {
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
        }
      })
      .from(schema.activities)
      .innerJoin(schema.users, eq(schema.activities.userId, schema.users.id))
      .where(and(
        eq(schema.activities.entityType, "board"),
        eq(schema.activities.entityId, boardId),
        eq(schema.activities.type, "saveFilter")
      ))
      .orderBy(desc(schema.activities.createdAt));

      // Common filter presets
      const presetFilters = [
        {
          id: "preset-my-cards",
          name: "My Cards",
          description: "Cards assigned to me",
          filter: { assignedToMe: true },
          isPreset: true
        },
        {
          id: "preset-overdue",
          name: "Overdue Cards",
          description: "Cards that are past due",
          filter: { due: "overdue" },
          isPreset: true
        },
        {
          id: "preset-due-today",
          name: "Due Today",
          description: "Cards due today",
          filter: { due: "today" },
          isPreset: true
        },
        {
          id: "preset-no-labels",
          name: "No Labels",
          description: "Cards without any labels",
          filter: { hasLabels: false },
          isPreset: true
        },
        {
          id: "preset-archived",
          name: "Archived Cards",
          description: "All archived cards",
          filter: { archived: "true" },
          isPreset: true
        }
      ];

      // Transform saved filters
      const savedFilters = filterActivities.map(activity => ({
        id: activity.id,
        name: activity.metadata?.name || "Unnamed Filter",
        description: activity.description,
        filter: activity.metadata?.filter || {},
        createdBy: activity.user,
        createdAt: activity.createdAt,
        isPreset: false
      }));

      res.json({
        presets: presetFilters,
        saved: savedFilters,
        total: presetFilters.length + savedFilters.length
      });
    } catch (error) {
      console.error("Error fetching board filters:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:boardId/filters - Save new filter
  router.post("/api/boards/:boardId/filters", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { name, description, filter } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!name || !filter) {
        return res.status(400).json({ error: "Name and filter are required" });
      }

      // Get board to verify it exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Save filter as activity
      const [savedFilter] = await db.insert(schema.activities).values({
        type: "saveFilter",
        description: description || `Saved filter: ${name}`,
        entityType: "board",
        entityId: boardId,
        workspaceId: board.workspaceId,
        userId,
        metadata: {
          name,
          filter,
          description
        }
      }).returning();

      // Get user info for response
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, userId));

      const responseData = {
        id: savedFilter.id,
        name,
        description: description || `Saved filter: ${name}`,
        filter,
        createdBy: {
          id: user?.id,
          name: user?.name,
          email: user?.email,
        },
        createdAt: savedFilter.createdAt,
        isPreset: false
      };

      res.status(201).json(responseData);
    } catch (error) {
      console.error("Error saving filter:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:boardId/export - Export board data
  router.post("/api/boards/:boardId/export", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { format = 'json', includeArchived = false, includeActivities = false } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Get board with all related data
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      // Get lists
      let listConditions = [eq(schema.boardLists.boardId, boardId)];
      if (!includeArchived) {
        listConditions.push(sql`${schema.boardLists.archivedAt} IS NULL`);
      }
      
      const lists = await db.select()
        .from(schema.boardLists)
        .where(and(...listConditions))
        .orderBy(schema.boardLists.position);

      // Get cards for each list
      const listsWithCards = [];
      for (const list of lists) {
        let cardConditions = [eq(schema.cards.listId, list.id)];
        if (!includeArchived) {
          cardConditions.push(sql`${schema.cards.archivedAt} IS NULL`);
        }
        
        const cards = await db.select()
          .from(schema.cards)
          .where(and(...cardConditions))
          .orderBy(schema.cards.position);

        // Get additional data for each card
        const cardsWithDetails = [];
        for (const card of cards) {
          // Get card labels
          const cardLabels = await db.select({
            id: schema.labels.id,
            name: schema.labels.name,
            color: schema.labels.color
          })
          .from(schema.cardLabels)
          .innerJoin(schema.labels, eq(schema.cardLabels.labelId, schema.labels.id))
          .where(eq(schema.cardLabels.cardId, card.id));

          // Get card members
          const cardMembers = await db.select({
            id: schema.users.id,
            name: schema.users.name,
            email: schema.users.email,
            avatar: schema.users.avatar
          })
          .from(schema.cardMembers)
          .innerJoin(schema.users, eq(schema.cardMembers.userId, schema.users.id))
          .where(eq(schema.cardMembers.cardId, card.id));

          // Get checklists
          const checklists = await db.select()
            .from(schema.checklists)
            .where(eq(schema.checklists.cardId, card.id))
            .orderBy(schema.checklists.position);

          const checklistsWithItems = [];
          for (const checklist of checklists) {
            const items = await db.select()
              .from(schema.checklistItems)
              .where(eq(schema.checklistItems.checklistId, checklist.id))
              .orderBy(schema.checklistItems.position);
            
            checklistsWithItems.push({ ...checklist, items });
          }

          // Get attachments
          const attachments = await db.select()
            .from(schema.attachments)
            .where(and(
              eq(schema.attachments.entityType, "card"),
              eq(schema.attachments.entityId, card.id)
            ))
            .orderBy(desc(schema.attachments.createdAt));

          // Get comments
          const comments = await db.select({
            id: schema.comments.id,
            content: schema.comments.content,
            parentId: schema.comments.parentId,
            createdAt: schema.comments.createdAt,
            createdBy: {
              id: schema.users.id,
              name: schema.users.name,
              email: schema.users.email
            }
          })
          .from(schema.comments)
          .innerJoin(schema.users, eq(schema.comments.createdById, schema.users.id))
          .where(and(
            eq(schema.comments.entityType, "card"),
            eq(schema.comments.entityId, card.id)
          ))
          .orderBy(desc(schema.comments.createdAt));

          cardsWithDetails.push({
            ...card,
            labels: cardLabels,
            members: cardMembers,
            checklists: checklistsWithItems,
            attachments,
            comments
          });
        }

        listsWithCards.push({
          ...list,
          cards: cardsWithDetails
        });
      }

      // Get board labels
      const boardLabels = await db.select()
        .from(schema.labels)
        .where(eq(schema.labels.boardId, boardId))
        .orderBy(schema.labels.position);

      // Get board members
      const boardMembers = await db.select({
        id: schema.workspaceMembers.id,
        userId: schema.workspaceMembers.userId,
        role: schema.workspaceMembers.role,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.workspaceMembers)
      .innerJoin(schema.users, eq(schema.workspaceMembers.userId, schema.users.id))
      .where(eq(schema.workspaceMembers.workspaceId, board.workspaceId));

      // Get activities if requested
      let activities = [];
      if (includeActivities) {
        activities = await db.select({
          id: schema.activities.id,
          type: schema.activities.type,
          description: schema.activities.description,
          entityType: schema.activities.entityType,
          entityId: schema.activities.entityId,
          metadata: schema.activities.metadata,
          createdAt: schema.activities.createdAt,
          user: {
            id: schema.users.id,
            name: schema.users.name,
            email: schema.users.email
          }
        })
        .from(schema.activities)
        .innerJoin(schema.users, eq(schema.activities.userId, schema.users.id))
        .where(eq(schema.activities.workspaceId, board.workspaceId))
        .orderBy(desc(schema.activities.createdAt))
        .limit(1000); // Limit to last 1000 activities
      }

      // Compile export data
      const exportData = {
        board: {
          id: board.id,
          title: board.title,
          description: board.description,
          createdAt: board.createdAt,
          updatedAt: board.updatedAt
        },
        lists: listsWithCards,
        labels: boardLabels,
        members: boardMembers,
        activities: includeActivities ? activities : [],
        exportInfo: {
          exportedAt: new Date().toISOString(),
          exportedBy: userId,
          format,
          includeArchived,
          includeActivities,
          version: "1.0"
        }
      };

      // Log export activity
      await db.insert(schema.activities).values({
        type: "exportBoard",
        description: `Exported board: ${board.title} (${format.toUpperCase()})`,
        entityType: "board",
        entityId: boardId,
        workspaceId: board.workspaceId,
        userId,
        metadata: { format, includeArchived, includeActivities }
      });

      // Return based on format
      if (format === 'csv') {
        // For CSV, we'll flatten the data structure
        const csvData = [];
        for (const list of listsWithCards) {
          for (const card of list.cards) {
            csvData.push({
              'Board Title': board.title,
              'List Title': list.title,
              'Card Title': card.title,
              'Card Description': card.description || '',
              'Due Date': card.dueDate || '',
              'Labels': card.labels.map(l => l.name).join(', '),
              'Members': card.members.map(m => m.name).join(', '),
              'Checklist Progress': card.checklists.length > 0 ? 
                `${card.checklists.reduce((acc, cl) => acc + cl.items.filter(i => i.completed).length, 0)}/${card.checklists.reduce((acc, cl) => acc + cl.items.length, 0)}` : '',
              'Comments Count': card.comments.length,
              'Attachments Count': card.attachments.length,
              'Created At': card.createdAt,
              'Updated At': card.updatedAt
            });
          }
        }
        
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${board.title.replace(/[^a-zA-Z0-9]/g, '_')}_export.csv"`);
        
        // Simple CSV generation
        if (csvData.length > 0) {
          const headers = Object.keys(csvData[0]);
          const csvContent = [
            headers.join(','),
            ...csvData.map(row => headers.map(header => `"${row[header]}"`).join(','))
          ].join('\n');
          
          res.send(csvContent);
        } else {
          res.send('No data to export');
        }
      } else {
        // Default to JSON
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="${board.title.replace(/[^a-zA-Z0-9]/g, '_')}_export.json"`);
        res.json(exportData);
      }
    } catch (error) {
      console.error("Error exporting board:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Custom Fields API
  // GET /api/boards/:boardId/custom-fields - List board custom fields
  router.get("/api/boards/:boardId/custom-fields", async (req, res) => {
    try {
      const { boardId } = req.params;
      
      // Verify board exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      const customFields = await db.select()
        .from(schema.customFields)
        .where(eq(schema.customFields.boardId, boardId))
        .orderBy(schema.customFields.createdAt);
      
      res.json(customFields);
    } catch (error) {
      console.error("Error fetching custom fields:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/boards/:boardId/custom-fields - Create board custom field
  router.post("/api/boards/:boardId/custom-fields", async (req, res) => {
    try {
      const { boardId } = req.params;
      const { name, type, options } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!name || !type) {
        return res.status(400).json({ error: "Name and type are required" });
      }

      // Validate type
      const validTypes = ["text", "number", "date", "checkbox", "dropdown"];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ error: "Invalid type. Must be one of: text, number, date, checkbox, dropdown" });
      }

      // Verify board exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      const [customField] = await db.insert(schema.customFields).values({
        name,
        type,
        options: options || null,
        boardId,
      }).returning();

      // Log activity
      await db.insert(schema.activities).values({
        type: "createCustomField",
        description: `Created custom field: ${name}`,
        entityType: "board",
        entityId: boardId,
        workspaceId: board.workspaceId,
        userId,
        metadata: { customFieldId: customField.id, fieldType: type }
      });

      res.status(201).json(customField);
    } catch (error) {
      console.error("Error creating custom field:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PATCH /api/boards/:boardId/custom-fields/:fieldId - Update custom field
  router.patch("/api/boards/:boardId/custom-fields/:fieldId", async (req, res) => {
    try {
      const { boardId, fieldId } = req.params;
      const { name, type, options } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify board exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      const updateData: any = { updatedAt: new Date() };
      if (name !== undefined) updateData.name = name;
      if (type !== undefined) {
        const validTypes = ["text", "number", "date", "checkbox", "dropdown"];
        if (!validTypes.includes(type)) {
          return res.status(400).json({ error: "Invalid type. Must be one of: text, number, date, checkbox, dropdown" });
        }
        updateData.type = type;
      }
      if (options !== undefined) updateData.options = options;

      const [customField] = await db.update(schema.customFields)
        .set(updateData)
        .where(and(
          eq(schema.customFields.id, fieldId),
          eq(schema.customFields.boardId, boardId)
        ))
        .returning();

      if (!customField) {
        return res.status(404).json({ error: "Custom field not found" });
      }

      // Log activity
      await db.insert(schema.activities).values({
        type: "updateCustomField",
        description: `Updated custom field: ${customField.name}`,
        entityType: "board",
        entityId: boardId,
        workspaceId: board.workspaceId,
        userId,
        metadata: { customFieldId: fieldId, changes: updateData }
      });

      res.json(customField);
    } catch (error) {
      console.error("Error updating custom field:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/boards/:boardId/custom-fields/:fieldId - Delete custom field
  router.delete("/api/boards/:boardId/custom-fields/:fieldId", async (req, res) => {
    try {
      const { boardId, fieldId } = req.params;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify board exists
      const [board] = await db.select()
        .from(schema.boards)
        .where(eq(schema.boards.id, boardId));
      
      if (!board) {
        return res.status(404).json({ error: "Board not found" });
      }

      await db.transaction(async (tx) => {
        // Get custom field info before deletion
        const [customField] = await tx.select()
          .from(schema.customFields)
          .where(and(
            eq(schema.customFields.id, fieldId),
            eq(schema.customFields.boardId, boardId)
          ));

        if (!customField) {
          throw new Error("Custom field not found");
        }

        // Delete all card custom field values for this field
        await tx.delete(schema.cardCustomFieldValues)
          .where(eq(schema.cardCustomFieldValues.fieldId, fieldId));

        // Delete the custom field
        await tx.delete(schema.customFields)
          .where(eq(schema.customFields.id, fieldId));

        // Log activity
        await tx.insert(schema.activities).values({
          type: "deleteCustomField",
          description: `Deleted custom field: ${customField.name}`,
          entityType: "board",
          entityId: boardId,
          workspaceId: board.workspaceId,
          userId,
          metadata: { deletedCustomFieldId: fieldId, fieldName: customField.name }
        });
      });

      res.json({ message: "Custom field deleted successfully" });
    } catch (error) {
      console.error("Error deleting custom field:", error);
      if (error.message === "Custom field not found") {
        return res.status(404).json({ error: "Custom field not found" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET /api/cards/:cardId/custom-fields - Get card custom field values
  router.get("/api/cards/:cardId/custom-fields", async (req, res) => {
    try {
      const { cardId } = req.params;
      
      // Verify card exists and get board info
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Get board to find custom fields
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (!list) {
        return res.status(404).json({ error: "List not found" });
      }

      // Get card custom field values with field definitions
      const customFieldValues = await db.select({
        id: schema.cardCustomFieldValues.id,
        value: schema.cardCustomFieldValues.value,
        fieldId: schema.cardCustomFieldValues.fieldId,
        field: {
          id: schema.customFields.id,
          name: schema.customFields.name,
          type: schema.customFields.type,
          options: schema.customFields.options,
        }
      })
      .from(schema.cardCustomFieldValues)
      .innerJoin(schema.customFields, eq(schema.cardCustomFieldValues.fieldId, schema.customFields.id))
      .where(and(
        eq(schema.cardCustomFieldValues.cardId, cardId),
        eq(schema.customFields.boardId, list.boardId)
      ));
      
      res.json(customFieldValues);
    } catch (error) {
      console.error("Error fetching card custom fields:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/cards/:cardId/custom-fields - Set multiple card custom field values
  router.put("/api/cards/:cardId/custom-fields", async (req, res) => {
    try {
      const { cardId } = req.params;
      const { customFieldValues } = req.body; // Array of {fieldId, value}
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      if (!Array.isArray(customFieldValues)) {
        return res.status(400).json({ error: "customFieldValues must be an array" });
      }

      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      const updatedValues = await db.transaction(async (tx) => {
        const results = [];
        
        for (const { fieldId, value } of customFieldValues) {
          // Check if value already exists
          const [existingValue] = await tx.select()
            .from(schema.cardCustomFieldValues)
            .where(and(
              eq(schema.cardCustomFieldValues.cardId, cardId),
              eq(schema.cardCustomFieldValues.fieldId, fieldId)
            ));

          if (existingValue) {
            // Update existing value
            const [updated] = await tx.update(schema.cardCustomFieldValues)
              .set({ 
                value: value || null, 
                updatedAt: new Date() 
              })
              .where(eq(schema.cardCustomFieldValues.id, existingValue.id))
              .returning();
            results.push(updated);
          } else {
            // Create new value
            const [created] = await tx.insert(schema.cardCustomFieldValues).values({
              cardId,
              fieldId,
              value: value || null,
            }).returning();
            results.push(created);
          }
        }
        
        return results;
      });

      res.json(updatedValues);
    } catch (error) {
      console.error("Error updating card custom fields:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // PUT /api/cards/:cardId/custom-fields/:fieldId - Set specific card custom field value
  router.put("/api/cards/:cardId/custom-fields/:fieldId", async (req, res) => {
    try {
      const { cardId, fieldId } = req.params;
      const { value } = req.body;
      const userId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Verify custom field exists and belongs to the same board
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (!list) {
        return res.status(404).json({ error: "List not found" });
      }

      const [customField] = await db.select()
        .from(schema.customFields)
        .where(and(
          eq(schema.customFields.id, fieldId),
          eq(schema.customFields.boardId, list.boardId)
        ));

      if (!customField) {
        return res.status(404).json({ error: "Custom field not found" });
      }

      // Check if value already exists
      const [existingValue] = await db.select()
        .from(schema.cardCustomFieldValues)
        .where(and(
          eq(schema.cardCustomFieldValues.cardId, cardId),
          eq(schema.cardCustomFieldValues.fieldId, fieldId)
        ));

      let customFieldValue;
      if (existingValue) {
        // Update existing value
        [customFieldValue] = await db.update(schema.cardCustomFieldValues)
          .set({ 
            value: value || null, 
            updatedAt: new Date() 
          })
          .where(eq(schema.cardCustomFieldValues.id, existingValue.id))
          .returning();
      } else {
        // Create new value
        [customFieldValue] = await db.insert(schema.cardCustomFieldValues).values({
          cardId,
          fieldId,
          value: value || null,
        }).returning();
      }

      res.json(customFieldValue);
    } catch (error) {
      console.error("Error setting card custom field value:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Card Members API
  // GET /api/cards/:cardId/members - List card members
  router.get("/api/cards/:cardId/members", async (req, res) => {
    try {
      const { cardId } = req.params;
      
      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      const cardMembers = await db.select({
        id: schema.cardMembers.id,
        userId: schema.cardMembers.userId,
        createdAt: schema.cardMembers.createdAt,
        user: {
          id: schema.users.id,
          email: schema.users.email,
          name: schema.users.name,
          avatar: schema.users.avatar,
        }
      })
      .from(schema.cardMembers)
      .innerJoin(schema.users, eq(schema.cardMembers.userId, schema.users.id))
      .where(eq(schema.cardMembers.cardId, cardId));
      
      res.json(cardMembers);
    } catch (error) {
      console.error("Error fetching card members:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // POST /api/cards/:cardId/members/:userId - Add member to card
  router.post("/api/cards/:cardId/members/:userId", async (req, res) => {
    try {
      const { cardId, userId: memberUserId } = req.params;
      const currentUserId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!currentUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Verify user exists
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, memberUserId));
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Check if user is already a member
      const [existing] = await db.select()
        .from(schema.cardMembers)
        .where(and(
          eq(schema.cardMembers.cardId, cardId),
          eq(schema.cardMembers.userId, memberUserId)
        ));

      if (existing) {
        return res.status(409).json({ error: "User is already a member of this card" });
      }

      // Add member to card
      const [cardMember] = await db.insert(schema.cardMembers).values({
        cardId,
        userId: memberUserId,
      }).returning();

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "addMemberToCard",
            description: `Added ${user.name} to card: ${card.title}`,
            entityType: "card",
            entityId: cardId,
            workspaceId: board.workspaceId,
            userId: currentUserId,
            metadata: { addedUserId: memberUserId, memberName: user.name }
          });
        }
      }

      const responseData = {
        id: cardMember.id,
        userId: cardMember.userId,
        createdAt: cardMember.createdAt,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatar: user.avatar,
        }
      };

      res.status(201).json(responseData);
    } catch (error) {
      console.error("Error adding member to card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // DELETE /api/cards/:cardId/members/:userId - Remove member from card
  router.delete("/api/cards/:cardId/members/:userId", async (req, res) => {
    try {
      const { cardId, userId: memberUserId } = req.params;
      const currentUserId = process.env.AUTH_DISABLED === "true" ? "550e8400-e29b-41d4-a716-446655440000" : (req.user as User)?.id;
      
      if (!currentUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }

      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      // Get member info before deletion
      const [cardMember] = await db.select()
        .from(schema.cardMembers)
        .where(and(
          eq(schema.cardMembers.cardId, cardId),
          eq(schema.cardMembers.userId, memberUserId)
        ));

      if (!cardMember) {
        return res.status(404).json({ error: "User is not a member of this card" });
      }

      // Get user info for activity logging
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, memberUserId));

      // Remove member from card
      await db.delete(schema.cardMembers)
        .where(and(
          eq(schema.cardMembers.cardId, cardId),
          eq(schema.cardMembers.userId, memberUserId)
        ));

      // Get board info for activity logging
      const [list] = await db.select()
        .from(schema.boardLists)
        .where(eq(schema.boardLists.id, card.listId));
      
      if (list) {
        const [board] = await db.select()
          .from(schema.boards)
          .where(eq(schema.boards.id, list.boardId));

        if (board) {
          await db.insert(schema.activities).values({
            type: "removeMemberFromCard",
            description: `Removed ${user?.name || memberUserId} from card: ${card.title}`,
            entityType: "card",
            entityId: cardId,
            workspaceId: board.workspaceId,
            userId: currentUserId,
            metadata: { removedUserId: memberUserId, memberName: user?.name }
          });
        }
      }

      res.json({ message: "Member removed from card successfully" });
    } catch (error) {
      console.error("Error removing member from card:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // GET /api/cards/:cardId/labels - List card labels
  router.get("/api/cards/:cardId/labels", async (req, res) => {
    try {
      const { cardId } = req.params;
      
      // Verify card exists
      const [card] = await db.select()
        .from(schema.cards)
        .where(eq(schema.cards.id, cardId));
      
      if (!card) {
        return res.status(404).json({ error: "Card not found" });
      }

      const cardLabels = await db.select({
        id: schema.cardLabels.id,
        labelId: schema.cardLabels.labelId,
        createdAt: schema.cardLabels.createdAt,
        label: {
          id: schema.labels.id,
          name: schema.labels.name,
          color: schema.labels.color,
          position: schema.labels.position,
        }
      })
      .from(schema.cardLabels)
      .innerJoin(schema.labels, eq(schema.cardLabels.labelId, schema.labels.id))
      .where(eq(schema.cardLabels.cardId, cardId))
      .orderBy(schema.labels.position);
      
      res.json(cardLabels);
    } catch (error) {
      console.error("Error fetching card labels:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Mount the router
  app.use(router);
}