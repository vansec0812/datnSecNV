package vn.venha.cases;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

interface CaseRepository extends JpaRepository<CaseFile, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from CaseFile c where c.id=:id")
  Optional<CaseFile> lockCase(@Param("id") UUID id);
}
