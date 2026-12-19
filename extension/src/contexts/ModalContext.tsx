import React, { createContext, useContext, useState } from "react";
import { LinkLimitReachedModal } from "@/components/ui/link-limit-reached-modal";

interface ModalContextType {
  showLinkLimitModal: (collectionName?: string) => void;
}

const ModalContext = createContext<ModalContextType | undefined>(undefined);

export const useModal = () => {
  const context = useContext(ModalContext);
  if (context === undefined) {
    throw new Error("useModal must be used within a ModalProvider");
  }
  return context;
};

export const ModalProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [linkLimitModalOpen, setLinkLimitModalOpen] = useState(false);
  const [collectionName, setCollectionName] = useState<string | undefined>(
    undefined
  );

  const showLinkLimitModal = (name?: string) => {
    setCollectionName(name);
    setLinkLimitModalOpen(true);
  };

  return (
    <ModalContext.Provider value={{ showLinkLimitModal }}>
      {children}
      <LinkLimitReachedModal
        open={linkLimitModalOpen}
        onOpenChange={setLinkLimitModalOpen}
        collectionName={collectionName}
      />
    </ModalContext.Provider>
  );
};
