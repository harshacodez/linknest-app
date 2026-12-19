import React, { useState, useEffect } from "react";
import { CollectionState } from "@/stores/useCollectionsStore";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Check, PenLine } from "lucide-react";
import { motion } from "framer-motion";

interface AutoCollectionNameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (collection: Pick<CollectionState, "name">) => void;
  collection: CollectionState;
}

export function AutoCollectionNameDialog({
  open,
  onOpenChange,
  onSave,
  collection,
}: AutoCollectionNameDialogProps) {
  const [name, setName] = useState(collection?.name || "");

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (open && collection) {
      setName(collection.name);
    }
  }, [open, collection]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ name: name.trim() });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="flex items-center justify-center bg-primary/10 text-primary rounded-lg p-2 shadow-sm">
              <PenLine className="h-5 w-5" />
            </div>
            <DialogTitle className="text-xl">Edit Collection Name</DialogTitle>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Collection Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter collection name"
                required
                className="col-span-3"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!name.trim() || name.trim() === collection.name}
            >
              <motion.div
                className="flex items-center gap-1.5"
                whileTap={{ scale: 0.97 }}
              >
                <Check className="h-4 w-4" />
                Save Changes
              </motion.div>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
