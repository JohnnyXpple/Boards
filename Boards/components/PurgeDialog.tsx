import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PurgeDialog({
  open,
  onOpenChange,
  subject,
  phrase,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subject: string;
  phrase: string;
  onConfirm: () => void;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState("");

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setStep(1);
      setTyped("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="bg-background">
        {step === 1 ? (
          <>
            <DialogHeader>
              <DialogTitle>Delete forever? (1 of 2)</DialogTitle>
              <DialogDescription>
                {subject} will be removed for good, with every card and link on it. You will not be
                able to recover it afterwards.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                Keep it in Deleted
              </Button>
              <Button variant="destructive" onClick={() => setStep(2)}>
                Continue
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim() === phrase) {
                onConfirm();
                handleOpenChange(false);
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>Confirm permanent deletion (2 of 2)</DialogTitle>
              <DialogDescription>
                This is the last step and it cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <Label htmlFor="purge-phrase">
                Type <span className="font-semibold">{phrase}</span> to confirm
              </Label>
              <Input
                id="purge-phrase"
                autoComplete="off"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={typed.trim() !== phrase}>
                Delete forever
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
